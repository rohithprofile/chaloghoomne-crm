import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SignJWT, jwtVerify } from "jose";
import { prisma } from "@/lib/prisma";
import type { AuthUser, UserRole } from "@/types/crm";

export const SESSION_COOKIE_NAME = "cg_session";

const SESSION_DURATION = "7d";
const SESSION_MAX_AGE_SEC = 60 * 60 * 24 * 7;

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET?.trim();
  if (!secret) {
    throw new Error(
      "Server configuration error: JWT_SECRET environment variable is missing.",
    );
  }
  return new TextEncoder().encode(secret);
}

function isUserRole(value: unknown): value is UserRole {
  return value === "SUPER_ADMIN" || value === "ADMIN" || value === "AGENT";
}

export function hashPassword(password: string): string {
  const saltHex = crypto.randomBytes(16).toString("hex");
  const hashHex = crypto.scryptSync(password, saltHex, 64).toString("hex");
  return `scrypt:${saltHex}:${hashHex}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") {
    return false;
  }

  const [, saltHex, expectedHex] = parts;
  if (
    !saltHex ||
    !expectedHex ||
    expectedHex.length % 2 !== 0 ||
    !/^[0-9a-f]+$/i.test(saltHex) ||
    !/^[0-9a-f]+$/i.test(expectedHex)
  ) {
    return false;
  }

  try {
    const expectedBuf = Buffer.from(expectedHex, "hex");
    if (expectedBuf.length === 0) {
      return false;
    }
    const derivedBuf = crypto.scryptSync(password, saltHex, expectedBuf.length);
    if (derivedBuf.length !== expectedBuf.length) {
      return false;
    }
    return crypto.timingSafeEqual(derivedBuf, expectedBuf);
  } catch {
    return false;
  }
}

export function verifyAdminInviteCode(candidate?: string | null): boolean {
  const expected = process.env.ADMIN_INVITE_CODE?.trim();
  if (!expected) {
    return true;
  }
  const provided = candidate?.trim() ?? "";
  if (!provided) {
    return false;
  }
  const expectedDigest = crypto.createHash("sha256").update(expected).digest();
  const providedDigest = crypto.createHash("sha256").update(provided).digest();
  return crypto.timingSafeEqual(expectedDigest, providedDigest);
}

export async function createSessionToken(user: AuthUser): Promise<string> {
  const secretKey = getJwtSecret();
  return new SignJWT({
    name: user.name,
    email: user.email,
    role: user.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(SESSION_DURATION)
    .sign(secretKey);
}

export async function verifySessionToken(
  token: string,
): Promise<AuthUser | null> {
  const secretKey = getJwtSecret();
  if (!token) {
    return null;
  }

  try {
    const { payload } = await jwtVerify(token, secretKey, {
      algorithms: ["HS256"],
    });
    if (
      typeof payload.sub !== "string" ||
      typeof payload.name !== "string" ||
      typeof payload.email !== "string" ||
      !isUserRole(payload.role)
    ) {
      return null;
    }

    return {
      id: payload.sub,
      name: payload.name,
      email: payload.email,
      role: payload.role,
    };
  } catch {
    return null;
  }
}

export async function getSessionUser(): Promise<AuthUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    return null;
  }

  const claims = await verifySessionToken(token);
  if (!claims) {
    return null;
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: claims.id },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
    },
  });

  if (!dbUser || !dbUser.isActive) {
    return null;
  }

  return {
    id: dbUser.id,
    name: dbUser.name,
    email: dbUser.email,
    role: dbUser.role,
  };
}

export type AdminSessionResult =
  | { user: AuthUser; error: null }
  | { user: null; error: NextResponse };

export async function requireAdminSession(
  allowedRoles?: UserRole[],
): Promise<AdminSessionResult> {
  const user = await getSessionUser();
  if (!user) {
    return {
      user: null,
      error: NextResponse.json(
        {
          error: {
            code: "UNAUTHORIZED",
            message: "Authentication required or account inactive.",
          },
        },
        { status: 401 },
      ),
    };
  }

  if (
    allowedRoles &&
    allowedRoles.length > 0 &&
    !allowedRoles.includes(user.role)
  ) {
    return {
      user: null,
      error: NextResponse.json(
        {
          error: {
            code: "FORBIDDEN",
            message: "You do not have permission to perform this action.",
          },
        },
        { status: 403 },
      ),
    };
  }

  return { user, error: null };
}

export function attachSessionCookie(
  res: NextResponse,
  token: string,
): NextResponse {
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SEC,
  });
  return res;
}

export function clearSessionCookie(res: NextResponse): NextResponse {
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return res;
}

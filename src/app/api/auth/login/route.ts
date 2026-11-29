import { NextResponse } from "next/server";
import { z } from "zod";
import {
  attachSessionCookie,
  createSessionToken,
  verifyPassword,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getRequestClientIp } from "@/lib/rate-limit";
import { loginSchema } from "@/lib/validations/crm";
import {
  apiError,
  handleRouteError,
  rateLimitExceededResponse,
} from "@/app/api/_helpers";
import type { AuthUser } from "@/types/crm";

const DEMO_ADMIN_EMAIL = "admin@chaloghoomne.com";

export async function POST(req: Request): Promise<NextResponse> {
  const rl = checkRateLimit(
    `auth-login:${getRequestClientIp(req)}`,
    20,
    15 * 60_000,
  );
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.retryAfterSec);
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return apiError(400, "INVALID_JSON", "Request body must be valid JSON.");
  }

  try {
    let targetUserId: string;

    if (
      rawBody &&
      typeof rawBody === "object" &&
      (rawBody as { demo?: unknown }).demo === true
    ) {
      const demoUser = await prisma.user.findUnique({
        where: { email: DEMO_ADMIN_EMAIL },
        select: {
          id: true,
          isActive: true,
        },
      });

      if (!demoUser || !demoUser.isActive) {
        return apiError(
          404,
          "DEMO_USER_NOT_FOUND",
          "Seeded demo admin (admin@chaloghoomne.com) was not found or is inactive. Run database seed or use /setup.",
        );
      }
      targetUserId = demoUser.id;
    } else {
      const parsed = loginSchema.safeParse(rawBody);
      if (!parsed.success) {
        const flattened = z.flattenError(parsed.error);
        return apiError(
          400,
          "VALIDATION_ERROR",
          parsed.error.issues[0]?.message ?? "Invalid login payload.",
          flattened.fieldErrors,
        );
      }

      const candidate = await prisma.user.findUnique({
        where: { email: parsed.data.email },
        select: {
          id: true,
          passwordHash: true,
          isActive: true,
        },
      });

      if (
        !candidate ||
        !candidate.isActive ||
        !verifyPassword(parsed.data.password, candidate.passwordHash)
      ) {
        return apiError(
          401,
          "INVALID_CREDENTIALS",
          "Invalid email or password, or account is inactive.",
        );
      }
      targetUserId = candidate.id;
    }

    const updated = await prisma.user.update({
      where: { id: targetUserId },
      data: { lastLoginAt: new Date() },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
      },
    });

    const user: AuthUser = {
      id: updated.id,
      name: updated.name,
      email: updated.email,
      role: updated.role,
    };

    const token = await createSessionToken(user);
    const res = NextResponse.json({ user }, { status: 200 });
    return attachSessionCookie(res, token);
  } catch (error) {
    return handleRouteError(error, "POST /api/auth/login");
  }
}

import { NextResponse } from "next/server";
import { CrmAction, CrmEntity, Role } from "@prisma/client";
import {
  attachSessionCookie,
  createSessionToken,
  hashPassword,
  verifyAdminInviteCode,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getRequestClientIp } from "@/lib/rate-limit";
import { publishCrmEvent } from "@/lib/realtime/publish";
import { bootstrapAdminSchema, parseJsonBody } from "@/lib/validations/crm";
import {
  apiError,
  handleRouteError,
  rateLimitExceededResponse,
} from "@/app/api/_helpers";
import type { AuthUser } from "@/types/crm";

class SetupLockedError extends Error {
  constructor() {
    super(
      "Initial admin setup is locked. Ask an existing Super Admin to invite you from Team & Access or supply a valid ADMIN_INVITE_CODE.",
    );
    this.name = "SetupLockedError";
  }
}

export async function POST(req: Request): Promise<NextResponse> {
  const rl = checkRateLimit(
    `auth-bootstrap:${getRequestClientIp(req)}`,
    10,
    15 * 60_000,
  );
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.retryAfterSec);
  }

  const parsed = await parseJsonBody(req, bootstrapAdminSchema);
  if (parsed.error) {
    return parsed.error;
  }
  const data = parsed.data;

  try {
    const hasInviteCodeEnv = Boolean(process.env.ADMIN_INVITE_CODE?.trim());

    const result = await prisma.$transaction(async (tx) => {
      const userCount = await tx.user.count();
      if (userCount > 0) {
        if (!hasInviteCodeEnv || !verifyAdminInviteCode(data.inviteCode)) {
          throw new SetupLockedError();
        }
      }

      const roleToAssign = userCount === 0 ? Role.SUPER_ADMIN : Role.ADMIN;
      const created = await tx.user.create({
        data: {
          name: data.name,
          email: data.email,
          passwordHash: hashPassword(data.password),
          role: roleToAssign,
          isActive: true,
          lastLoginAt: new Date(),
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
        },
      });

      const authUser: AuthUser = {
        id: created.id,
        name: created.name,
        email: created.email,
        role: created.role,
      };

      const event = await publishCrmEvent(
        {
          entity: CrmEntity.USER,
          action: CrmAction.CREATED,
          entityId: created.id,
          title: `${roleToAssign === Role.SUPER_ADMIN ? "Super Admin" : "Admin"} ${created.name} onboarded`,
          detail: created.email,
          actorName: created.name,
        },
        tx,
      );

      return { user: authUser, event };
    });

    const token = await createSessionToken(result.user);
    const res = NextResponse.json(result, { status: 201 });
    return attachSessionCookie(res, token);
  } catch (error) {
    if (error instanceof SetupLockedError) {
      return apiError(403, "SETUP_LOCKED", error.message);
    }
    return handleRouteError(error, "POST /api/auth/bootstrap");
  }
}

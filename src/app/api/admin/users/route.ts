import { NextResponse } from "next/server";
import { CrmAction, CrmEntity, Role } from "@prisma/client";
import { z } from "zod";
import {
  hashPassword,
  requireAdminSession,
  verifyAdminInviteCode,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { publishCrmEvent } from "@/lib/realtime/publish";
import {
  createAdminUserSchema,
  parseJsonBody,
  updateAdminUserSchema,
} from "@/lib/validations/crm";
import { apiError, handleRouteError } from "@/app/api/_helpers";

export const dynamic = "force-dynamic";

const safeUserSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  isActive: true,
  lastLoginAt: true,
  createdAt: true,
  updatedAt: true,
  _count: {
    select: {
      leads: true,
      followUps: true,
      visas: true,
    },
  },
} as const;

const patchAdminUserSchema = z.intersection(
  z.object({
    id: z.string().trim().min(1, "User id is required.").max(64),
  }),
  updateAdminUserSchema,
);

export async function GET(): Promise<NextResponse> {
  const auth = await requireAdminSession();
  if (auth.error) {
    return auth.error;
  }

  try {
    const users = await prisma.user.findMany({
      select: safeUserSelect,
      orderBy: [{ role: "asc" }, { createdAt: "asc" }],
    });

    return NextResponse.json({ users }, { status: 200 });
  } catch (error) {
    return handleRouteError(error, "GET /api/admin/users");
  }
}

export async function POST(req: Request): Promise<NextResponse> {
  const auth = await requireAdminSession(["SUPER_ADMIN", "ADMIN"]);
  if (auth.error) {
    return auth.error;
  }

  const parsed = await parseJsonBody(req, createAdminUserSchema);
  if (parsed.error) {
    return parsed.error;
  }
  const data = parsed.data;

  if (
    process.env.ADMIN_INVITE_CODE?.trim() &&
    !verifyAdminInviteCode(data.inviteCode)
  ) {
    return apiError(
      403,
      "INVALID_INVITE_CODE",
      "A valid ADMIN_INVITE_CODE is required to provision a new team account.",
    );
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name: data.name,
          email: data.email,
          passwordHash: hashPassword(data.password),
          role: data.role,
          isActive: true,
        },
        select: safeUserSelect,
      });

      const event = await publishCrmEvent(
        {
          entity: CrmEntity.USER,
          action: CrmAction.CREATED,
          entityId: user.id,
          title: `Team member ${user.name} (${user.role}) added`,
          detail: user.email,
          actorName: auth.user.name,
        },
        tx,
      );

      return { user, event };
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleRouteError(error, "POST /api/admin/users");
  }
}

export async function PATCH(req: Request): Promise<NextResponse> {
  const auth = await requireAdminSession(["SUPER_ADMIN", "ADMIN"]);
  if (auth.error) {
    return auth.error;
  }

  const parsed = await parseJsonBody(req, patchAdminUserSchema);
  if (parsed.error) {
    return parsed.error;
  }
  const { id, name, role, isActive, password } = parsed.data;

  if (id === auth.user.id && isActive === false) {
    return apiError(
      400,
      "CANNOT_DEACTIVATE_SELF",
      "You cannot deactivate your own active session account.",
    );
  }

  try {
    const existing = await prisma.user.findUnique({
      where: { id },
      select: { id: true, name: true, email: true, role: true, isActive: true },
    });

    if (!existing) {
      return apiError(404, "NOT_FOUND", `Team member not found: ${id}`);
    }

    if (
      (existing.role === Role.SUPER_ADMIN || role === Role.SUPER_ADMIN) &&
      auth.user.role !== "SUPER_ADMIN"
    ) {
      return apiError(
        403,
        "FORBIDDEN",
        "Only a Super Admin can modify or assign the SUPER_ADMIN role.",
      );
    }

    const removesSuperAdmin =
      existing.role === Role.SUPER_ADMIN &&
      ((role !== undefined && role !== Role.SUPER_ADMIN) || isActive === false);

    if (removesSuperAdmin) {
      const activeSuperAdmins = await prisma.user.count({
        where: { role: Role.SUPER_ADMIN, isActive: true },
      });
      if (activeSuperAdmins <= 1) {
        return apiError(
          400,
          "LAST_SUPER_ADMIN",
          "Cannot demote or deactivate the last active Super Admin.",
        );
      }
    }

    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id },
        data: {
          ...(name !== undefined ? { name } : {}),
          ...(role !== undefined ? { role } : {}),
          ...(isActive !== undefined ? { isActive } : {}),
          ...(password !== undefined
            ? { passwordHash: hashPassword(password) }
            : {}),
        },
        select: safeUserSelect,
      });

      const event = await publishCrmEvent(
        {
          entity: CrmEntity.USER,
          action: CrmAction.UPDATED,
          entityId: user.id,
          title: `Updated access for ${user.name}`,
          detail: `${user.role} · ${user.isActive ? "Active" : "Inactive"}`,
          actorName: auth.user.name,
        },
        tx,
      );

      return { user, event };
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return handleRouteError(error, "PATCH /api/admin/users");
  }
}

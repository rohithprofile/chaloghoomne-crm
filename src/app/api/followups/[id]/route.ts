import { NextResponse } from "next/server";
import { CrmAction, CrmEntity, FollowUpStatus, type Prisma } from "@prisma/client";
import { requireAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { publishCrmEvent } from "@/lib/realtime/publish";
import { parseJsonBody, updateFollowUpSchema } from "@/lib/validations/crm";
import { apiError, handleRouteError } from "@/app/api/_helpers";

export const dynamic = "force-dynamic";

const followUpInclude = {
  lead: {
    select: {
      id: true,
      referenceCode: true,
      customerName: true,
      phone: true,
      whatsappNumber: true,
      email: true,
      destinationInterest: true,
      status: true,
      travelDate: true,
      travelersCount: true,
    },
  },
  assignedTo: {
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
    },
  },
} satisfies Prisma.FollowUpInclude;

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(
  _req: Request,
  context: RouteContext,
): Promise<NextResponse> {
  const auth = await requireAdminSession();
  if (auth.error) {
    return auth.error;
  }

  try {
    const { id } = await context.params;
    const followUp = await prisma.followUp.findUnique({
      where: { id },
      include: followUpInclude,
    });
    if (!followUp) {
      return apiError(404, "NOT_FOUND", `Follow-up not found: ${id}`);
    }
    return NextResponse.json({ followUp }, { status: 200 });
  } catch (error) {
    return handleRouteError(error, "GET /api/followups/[id]");
  }
}

export async function PATCH(
  req: Request,
  context: RouteContext,
): Promise<NextResponse> {
  const auth = await requireAdminSession();
  if (auth.error) {
    return auth.error;
  }

  const parsed = await parseJsonBody(req, updateFollowUpSchema);
  if (parsed.error) {
    return parsed.error;
  }
  const data = parsed.data;

  try {
    const { id } = await context.params;
    const existing = await prisma.followUp.findUnique({
      where: { id },
      include: {
        lead: {
          select: { referenceCode: true, customerName: true },
        },
      },
    });

    if (!existing) {
      return apiError(404, "NOT_FOUND", `Follow-up not found: ${id}`);
    }

    if (data.assignedToId) {
      const userExists = await prisma.user.findUnique({
        where: { id: data.assignedToId },
        select: { id: true },
      });
      if (!userExists) {
        return apiError(400, "INVALID_USER", "Referenced assigned user was not found.");
      }
    }

    let resolvedCompletedAt: Date | null | undefined = data.completedAt;
    if (data.status === FollowUpStatus.COMPLETED) {
      resolvedCompletedAt =
        data.completedAt ?? existing.completedAt ?? new Date();
    } else if (
      (data.status === FollowUpStatus.PENDING ||
        data.status === FollowUpStatus.CANCELLED) &&
      data.completedAt === undefined
    ) {
      resolvedCompletedAt = null;
    }

    const result = await prisma.$transaction(async (tx) => {
      const followUp = await tx.followUp.update({
        where: { id },
        data: {
          ...(data.assignedToId !== undefined
            ? { assignedToId: data.assignedToId }
            : {}),
          ...(data.channel !== undefined ? { channel: data.channel } : {}),
          ...(data.scheduledAt !== undefined
            ? { scheduledAt: data.scheduledAt }
            : {}),
          ...(data.status !== undefined ? { status: data.status } : {}),
          ...(data.remarks !== undefined ? { remarks: data.remarks } : {}),
          ...(data.outcome !== undefined ? { outcome: data.outcome } : {}),
          ...(resolvedCompletedAt !== undefined
            ? { completedAt: resolvedCompletedAt }
            : {}),
        },
        include: followUpInclude,
      });

      const event = await publishCrmEvent(
        {
          entity: CrmEntity.FOLLOWUP,
          action: CrmAction.UPDATED,
          entityId: followUp.id,
          title:
            followUp.status === FollowUpStatus.COMPLETED
              ? `Completed ${followUp.channel} follow-up for ${existing.lead.customerName}`
              : `Updated follow-up for ${existing.lead.customerName}`,
          detail: `${existing.lead.referenceCode} • ${followUp.status}`,
          actorName: auth.user.name,
        },
        tx,
      );

      return { followUp, event };
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return handleRouteError(error, "PATCH /api/followups/[id]");
  }
}

export async function DELETE(
  _req: Request,
  context: RouteContext,
): Promise<NextResponse> {
  const auth = await requireAdminSession();
  if (auth.error) {
    return auth.error;
  }

  try {
    const { id } = await context.params;
    const existing = await prisma.followUp.findUnique({
      where: { id },
      include: {
        lead: {
          select: { referenceCode: true, customerName: true },
        },
      },
    });

    if (!existing) {
      return apiError(404, "NOT_FOUND", `Follow-up not found: ${id}`);
    }

    const result = await prisma.$transaction(async (tx) => {
      await tx.followUp.delete({ where: { id } });

      const event = await publishCrmEvent(
        {
          entity: CrmEntity.FOLLOWUP,
          action: CrmAction.DELETED,
          entityId: id,
          title: `Removed follow-up for ${existing.lead.customerName}`,
          detail: existing.lead.referenceCode,
          actorName: auth.user.name,
        },
        tx,
      );

      return { deletedId: id, event };
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return handleRouteError(error, "DELETE /api/followups/[id]");
  }
}

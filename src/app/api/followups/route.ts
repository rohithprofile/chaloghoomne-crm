import { NextResponse } from "next/server";
import { CrmAction, CrmEntity, FollowUpStatus, type Prisma } from "@prisma/client";
import { requireAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { publishCrmEvent } from "@/lib/realtime/publish";
import { createFollowUpSchema, parseJsonBody } from "@/lib/validations/crm";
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

const VALID_BUCKETS = new Set([
  "all",
  "overdue",
  "today",
  "upcoming",
  "completed",
]);

export async function GET(req: Request): Promise<NextResponse> {
  const auth = await requireAdminSession();
  if (auth.error) {
    return auth.error;
  }

  try {
    const { searchParams } = new URL(req.url);
    const bucket = searchParams.get("bucket")?.trim().toLowerCase() || "all";
    const leadId = searchParams.get("leadId")?.trim();
    const assignedToId = searchParams.get("assignedToId")?.trim();

    if (!VALID_BUCKETS.has(bucket)) {
      return apiError(
        400,
        "VALIDATION_ERROR",
        `Invalid follow-up bucket: ${bucket}. Expected one of all, overdue, today, upcoming, completed.`,
      );
    }

    const now = new Date();
    const endOfToday = new Date(now);
    endOfToday.setHours(23, 59, 59, 999);

    const where: Prisma.FollowUpWhereInput = {};
    if (leadId) {
      where.leadId = leadId;
    }
    if (assignedToId) {
      where.assignedToId = assignedToId;
    }

    if (bucket === "overdue") {
      where.status = FollowUpStatus.PENDING;
      where.scheduledAt = { lt: now };
    } else if (bucket === "today") {
      where.status = FollowUpStatus.PENDING;
      where.scheduledAt = { gte: now, lte: endOfToday };
    } else if (bucket === "upcoming") {
      where.status = FollowUpStatus.PENDING;
      where.scheduledAt = { gt: endOfToday };
    } else if (bucket === "completed") {
      where.status = FollowUpStatus.COMPLETED;
    }

    const followUps = await prisma.followUp.findMany({
      where,
      include: followUpInclude,
      orderBy:
        bucket === "completed"
          ? [{ completedAt: "desc" }, { scheduledAt: "desc" }]
          : [{ status: "asc" }, { scheduledAt: "asc" }],
    });

    return NextResponse.json({ followUps }, { status: 200 });
  } catch (error) {
    return handleRouteError(error, "GET /api/followups");
  }
}

export async function POST(req: Request): Promise<NextResponse> {
  const auth = await requireAdminSession();
  if (auth.error) {
    return auth.error;
  }

  const parsed = await parseJsonBody(req, createFollowUpSchema);
  if (parsed.error) {
    return parsed.error;
  }
  const data = parsed.data;

  try {
    const lead = await prisma.lead.findUnique({
      where: { id: data.leadId },
      select: { id: true, referenceCode: true, customerName: true },
    });
    if (!lead) {
      return apiError(404, "NOT_FOUND", `Lead not found: ${data.leadId}`);
    }

    const assigneeId =
      data.assignedToId === undefined ? auth.user.id : data.assignedToId;
    if (assigneeId) {
      const userExists = await prisma.user.findUnique({
        where: { id: assigneeId },
        select: { id: true },
      });
      if (!userExists) {
        return apiError(400, "INVALID_USER", "Referenced assigned user was not found.");
      }
    }

    const result = await prisma.$transaction(async (tx) => {
      const followUp = await tx.followUp.create({
        data: {
          leadId: data.leadId,
          assignedToId: assigneeId,
          channel: data.channel,
          scheduledAt: data.scheduledAt,
          status: data.status,
          remarks: data.remarks,
          outcome: data.outcome ?? null,
          completedAt: data.status === FollowUpStatus.COMPLETED ? new Date() : null,
        },
        include: followUpInclude,
      });

      const event = await publishCrmEvent(
        {
          entity: CrmEntity.FOLLOWUP,
          action: CrmAction.CREATED,
          entityId: followUp.id,
          title: `${followUp.channel} follow-up scheduled for ${lead.customerName}`,
          detail: `${lead.referenceCode} • ${followUp.remarks.slice(0, 100)}`,
          actorName: auth.user.name,
        },
        tx,
      );

      return { followUp, event };
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleRouteError(error, "POST /api/followups");
  }
}

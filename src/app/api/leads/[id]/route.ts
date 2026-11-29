import { NextResponse } from "next/server";
import { CrmAction, CrmEntity, type Prisma } from "@prisma/client";
import { requireAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { publishCrmEvent } from "@/lib/realtime/publish";
import { parseJsonBody, updateLeadSchema } from "@/lib/validations/crm";
import { apiError, enrichVisaRecord, handleRouteError } from "@/app/api/_helpers";

export const dynamic = "force-dynamic";

const leadDetailInclude = {
  package: true,
  assignedTo: {
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
    },
  },
  followUps: {
    orderBy: [{ scheduledAt: "desc" as const }, { id: "asc" as const }],
    include: {
      assignedTo: {
        select: {
          id: true,
          name: true,
          role: true,
        },
      },
    },
  },
  visas: {
    orderBy: [{ createdAt: "desc" as const }],
    include: {
      handledBy: {
        select: {
          id: true,
          name: true,
          role: true,
        },
      },
    },
  },
  bookings: {
    orderBy: [{ createdAt: "desc" as const }],
    include: {
      package: {
        select: {
          id: true,
          title: true,
          destination: true,
          country: true,
          durationDays: true,
          durationNights: true,
          basePriceInr: true,
          imageUrl: true,
        },
      },
    },
  },
  aiLogs: {
    orderBy: [{ createdAt: "desc" as const }],
    take: 20,
  },
} satisfies Prisma.LeadInclude;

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
    const lead = await prisma.lead.findUnique({
      where: { id },
      include: leadDetailInclude,
    });

    if (!lead) {
      return apiError(404, "NOT_FOUND", `Lead not found: ${id}`);
    }

    const enrichedLead = {
      ...lead,
      visas: lead.visas.map((visa) => enrichVisaRecord(visa)),
    };

    return NextResponse.json({ lead: enrichedLead }, { status: 200 });
  } catch (error) {
    return handleRouteError(error, "GET /api/leads/[id]");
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

  const parsed = await parseJsonBody(req, updateLeadSchema);
  if (parsed.error) {
    return parsed.error;
  }
  const data = parsed.data;

  try {
    const { id } = await context.params;
    const existing = await prisma.lead.findUnique({
      where: { id },
      select: {
        id: true,
        referenceCode: true,
        customerName: true,
        status: true,
      },
    });

    if (!existing) {
      return apiError(404, "NOT_FOUND", `Lead not found: ${id}`);
    }

    if (data.packageId) {
      const pkgExists = await prisma.tourPackage.findUnique({
        where: { id: data.packageId },
        select: { id: true },
      });
      if (!pkgExists) {
        return apiError(400, "INVALID_PACKAGE", "Referenced tour package was not found.");
      }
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

    const result = await prisma.$transaction(async (tx) => {
      const updated = await tx.lead.update({
        where: { id },
        data: {
          ...(data.customerName !== undefined ? { customerName: data.customerName } : {}),
          ...(data.phone !== undefined ? { phone: data.phone } : {}),
          ...(data.whatsappNumber !== undefined
            ? { whatsappNumber: data.whatsappNumber }
            : {}),
          ...(data.email !== undefined ? { email: data.email } : {}),
          ...(data.source !== undefined ? { source: data.source } : {}),
          ...(data.inquiryType !== undefined ? { inquiryType: data.inquiryType } : {}),
          ...(data.destinationInterest !== undefined
            ? { destinationInterest: data.destinationInterest }
            : {}),
          ...(data.travelDate !== undefined ? { travelDate: data.travelDate } : {}),
          ...(data.travelersCount !== undefined
            ? { travelersCount: data.travelersCount }
            : {}),
          ...(data.budgetInr !== undefined ? { budgetInr: data.budgetInr } : {}),
          ...(data.notes !== undefined ? { notes: data.notes } : {}),
          ...(data.status !== undefined ? { status: data.status } : {}),
          ...(data.packageId !== undefined ? { packageId: data.packageId } : {}),
          ...(data.assignedToId !== undefined ? { assignedToId: data.assignedToId } : {}),
        },
        include: leadDetailInclude,
      });

      const stageChanged =
        data.status !== undefined && data.status !== existing.status;

      const event = await publishCrmEvent(
        {
          entity: CrmEntity.LEAD,
          action: CrmAction.UPDATED,
          entityId: updated.id,
          title: stageChanged
            ? `Lead ${updated.referenceCode} moved to ${updated.status.replace(/_/g, " ")}`
            : `Updated lead ${updated.referenceCode} (${updated.customerName})`,
          detail: stageChanged
            ? `${updated.customerName}: ${existing.status} -> ${updated.status}`
            : updated.destinationInterest,
          actorName: auth.user.name,
        },
        tx,
      );

      return {
        lead: {
          ...updated,
          visas: updated.visas.map((visa) => enrichVisaRecord(visa)),
        },
        event,
      };
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return handleRouteError(error, "PATCH /api/leads/[id]");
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
    const existing = await prisma.lead.findUnique({
      where: { id },
      select: { id: true, referenceCode: true, customerName: true },
    });

    if (!existing) {
      return apiError(404, "NOT_FOUND", `Lead not found: ${id}`);
    }

    const result = await prisma.$transaction(async (tx) => {
      await tx.lead.delete({ where: { id } });

      const event = await publishCrmEvent(
        {
          entity: CrmEntity.LEAD,
          action: CrmAction.DELETED,
          entityId: id,
          title: `Deleted lead ${existing.referenceCode}`,
          detail: existing.customerName,
          actorName: auth.user.name,
        },
        tx,
      );

      return { deletedId: id, event };
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return handleRouteError(error, "DELETE /api/leads/[id]");
  }
}

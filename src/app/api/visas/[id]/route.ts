import { NextResponse } from "next/server";
import { CrmAction, CrmEntity, VisaStatus, type Prisma } from "@prisma/client";
import { requireAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { publishCrmEvent } from "@/lib/realtime/publish";
import { parseJsonBody, updateVisaSchema } from "@/lib/validations/crm";
import {
  apiError,
  enrichVisaRecord,
  handleRouteError,
} from "@/app/api/_helpers";

export const dynamic = "force-dynamic";

const visaInclude = {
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
  booking: {
    select: {
      id: true,
      bookingRef: true,
      bookingStatus: true,
    },
  },
  handledBy: {
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
    },
  },
} satisfies Prisma.VisaApplicationInclude;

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
    const visa = await prisma.visaApplication.findUnique({
      where: { id },
      include: visaInclude,
    });

    if (!visa) {
      return apiError(404, "NOT_FOUND", `Visa application not found: ${id}`);
    }

    return NextResponse.json({ visa: enrichVisaRecord(visa) }, { status: 200 });
  } catch (error) {
    return handleRouteError(error, "GET /api/visas/[id]");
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

  const parsed = await parseJsonBody(req, updateVisaSchema);
  if (parsed.error) {
    return parsed.error;
  }
  const data = parsed.data;

  try {
    const { id } = await context.params;
    const existing = await prisma.visaApplication.findUnique({
      where: { id },
      include: {
        lead: {
          select: { customerName: true, referenceCode: true },
        },
      },
    });

    if (!existing) {
      return apiError(404, "NOT_FOUND", `Visa application not found: ${id}`);
    }

    if (data.leadId) {
      const leadExists = await prisma.lead.findUnique({
        where: { id: data.leadId },
        select: { id: true },
      });
      if (!leadExists) {
        return apiError(400, "INVALID_LEAD", "Referenced lead was not found.");
      }
    }

    if (data.bookingId) {
      const bookingExists = await prisma.booking.findUnique({
        where: { id: data.bookingId },
        select: { id: true },
      });
      if (!bookingExists) {
        return apiError(400, "INVALID_BOOKING", "Referenced booking was not found.");
      }
    }

    if (data.handledById) {
      const userExists = await prisma.user.findUnique({
        where: { id: data.handledById },
        select: { id: true },
      });
      if (!userExists) {
        return apiError(400, "INVALID_USER", "Referenced handler user was not found.");
      }
    }

    const autoSubmissionDate =
      data.status === VisaStatus.SUBMITTED_TO_EMBASSY &&
      !existing.submissionDate &&
      data.submissionDate === undefined
        ? new Date()
        : data.submissionDate;

    const result = await prisma.$transaction(async (tx) => {
      const updated = await tx.visaApplication.update({
        where: { id },
        data: {
          ...(data.leadId !== undefined ? { leadId: data.leadId } : {}),
          ...(data.bookingId !== undefined ? { bookingId: data.bookingId } : {}),
          ...(data.handledById !== undefined ? { handledById: data.handledById } : {}),
          ...(data.country !== undefined ? { country: data.country } : {}),
          ...(data.visaType !== undefined ? { visaType: data.visaType } : {}),
          ...(data.processingSlaDays !== undefined
            ? { processingSlaDays: data.processingSlaDays }
            : {}),
          ...(data.status !== undefined ? { status: data.status } : {}),
          ...(data.documentChecklist !== undefined
            ? {
                documentChecklist:
                  data.documentChecklist as unknown as Prisma.InputJsonValue,
              }
            : {}),
          ...(data.feeAmountInr !== undefined
            ? { feeAmountInr: data.feeAmountInr }
            : {}),
          ...(data.feePaidInAdvance !== undefined
            ? { feePaidInAdvance: data.feePaidInAdvance }
            : {}),
          ...(data.otbRequired !== undefined
            ? { otbRequired: data.otbRequired }
            : {}),
          ...(data.otbCleared !== undefined ? { otbCleared: data.otbCleared } : {}),
          ...(data.travelDate !== undefined ? { travelDate: data.travelDate } : {}),
          ...(data.correctionInformedAt !== undefined
            ? { correctionInformedAt: data.correctionInformedAt }
            : {}),
          ...(autoSubmissionDate !== undefined
            ? { submissionDate: autoSubmissionDate }
            : {}),
          ...(data.expectedDecisionDate !== undefined
            ? { expectedDecisionDate: data.expectedDecisionDate }
            : {}),
          ...(data.embassyRemarks !== undefined
            ? { embassyRemarks: data.embassyRemarks }
            : {}),
        },
        include: visaInclude,
      });

      const visa = enrichVisaRecord(updated);
      const statusChanged =
        data.status !== undefined && data.status !== existing.status;

      const event = await publishCrmEvent(
        {
          entity: CrmEntity.VISA,
          action: CrmAction.UPDATED,
          entityId: visa.id,
          title: statusChanged
            ? `Visa ${visa.applicationRef} status -> ${visa.status.replace(/_/g, " ")}`
            : `Updated visa checklist/compliance for ${visa.applicationRef}`,
          detail: `${updated.lead.customerName} · ${visa.compliance.verifiedDocs}/${visa.compliance.totalDocs} verified docs`,
          actorName: auth.user.name,
        },
        tx,
      );

      return { visa, event };
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return handleRouteError(error, "PATCH /api/visas/[id]");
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
    const existing = await prisma.visaApplication.findUnique({
      where: { id },
      include: {
        lead: {
          select: { customerName: true },
        },
      },
    });

    if (!existing) {
      return apiError(404, "NOT_FOUND", `Visa application not found: ${id}`);
    }

    const result = await prisma.$transaction(async (tx) => {
      await tx.visaApplication.delete({ where: { id } });

      const event = await publishCrmEvent(
        {
          entity: CrmEntity.VISA,
          action: CrmAction.DELETED,
          entityId: id,
          title: `Deleted visa file ${existing.applicationRef}`,
          detail: existing.lead.customerName,
          actorName: auth.user.name,
        },
        tx,
      );

      return { deletedId: id, event };
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return handleRouteError(error, "DELETE /api/visas/[id]");
  }
}

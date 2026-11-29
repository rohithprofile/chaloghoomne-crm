import { NextResponse } from "next/server";
import { CrmAction, CrmEntity, VisaStatus, type Prisma } from "@prisma/client";
import { requireAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { publishCrmEvent } from "@/lib/realtime/publish";
import { DEFAULT_VISA_CHECKLIST, generateRefCode } from "@/lib/utils";
import {
  createVisaSchema,
  parseJsonBody,
  visaStatusEnum,
} from "@/lib/validations/crm";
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

export async function GET(req: Request): Promise<NextResponse> {
  const auth = await requireAdminSession();
  if (auth.error) {
    return auth.error;
  }

  try {
    const { searchParams } = new URL(req.url);
    const rawStatus = searchParams.get("status")?.trim();
    const country = searchParams.get("country")?.trim();
    const leadId = searchParams.get("leadId")?.trim();
    const urgent48h = searchParams.get("urgent48h") === "true";
    const otbPending = searchParams.get("otbPending") === "true";
    const q = searchParams.get("q")?.trim();

    const where: Prisma.VisaApplicationWhereInput = {};

    if (rawStatus) {
      const parsed = visaStatusEnum.safeParse(rawStatus);
      if (!parsed.success) {
        return apiError(400, "VALIDATION_ERROR", `Invalid visa status: ${rawStatus}`);
      }
      where.status = parsed.data;
    }

    if (country) {
      where.country = { contains: country, mode: "insensitive" };
    }

    if (leadId) {
      where.leadId = leadId;
    }

    if (q) {
      where.OR = [
        { applicationRef: { contains: q, mode: "insensitive" } },
        { country: { contains: q, mode: "insensitive" } },
        { lead: { customerName: { contains: q, mode: "insensitive" } } },
        { lead: { referenceCode: { contains: q, mode: "insensitive" } } },
      ];
    }

    const rows = await prisma.visaApplication.findMany({
      where,
      include: visaInclude,
      orderBy: [{ createdAt: "desc" }],
    });

    const now = new Date();
    let visas = rows.map((row) => enrichVisaRecord(row, now));

    if (urgent48h) {
      visas = visas.filter(
        (visa) =>
          visa.status !== VisaStatus.APPROVED &&
          visa.status !== VisaStatus.REJECTED &&
          (visa.compliance.isWithin48hWindow ||
            visa.compliance.isCorrectionLate),
      );
    }

    if (otbPending) {
      visas = visas.filter(
        (visa) =>
          visa.status !== VisaStatus.REJECTED &&
          visa.otbRequired &&
          !visa.otbCleared,
      );
    }

    return NextResponse.json({ visas }, { status: 200 });
  } catch (error) {
    return handleRouteError(error, "GET /api/visas");
  }
}

export async function POST(req: Request): Promise<NextResponse> {
  const auth = await requireAdminSession();
  if (auth.error) {
    return auth.error;
  }

  const parsed = await parseJsonBody(req, createVisaSchema);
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

    if (data.bookingId) {
      const bookingExists = await prisma.booking.findUnique({
        where: { id: data.bookingId },
        select: { id: true },
      });
      if (!bookingExists) {
        return apiError(400, "INVALID_BOOKING", "Referenced booking was not found.");
      }
    }

    const handlerId =
      data.handledById === undefined ? auth.user.id : data.handledById;
    if (handlerId) {
      const userExists = await prisma.user.findUnique({
        where: { id: handlerId },
        select: { id: true },
      });
      if (!userExists) {
        return apiError(400, "INVALID_USER", "Referenced handler user was not found.");
      }
    }

    const resolvedSubmissionDate =
      data.submissionDate !== undefined
        ? data.submissionDate
        : data.status === VisaStatus.SUBMITTED_TO_EMBASSY
          ? new Date()
          : null;

    const resolvedExpectedDecisionDate =
      data.expectedDecisionDate !== undefined
        ? data.expectedDecisionDate
        : resolvedSubmissionDate && data.processingSlaDays > 0
          ? new Date(
              resolvedSubmissionDate.getTime() +
                data.processingSlaDays * 24 * 60 * 60 * 1000,
            )
          : null;

    const result = await prisma.$transaction(async (tx) => {
      const created = await tx.visaApplication.create({
        data: {
          applicationRef: generateRefCode("CG-VS"),
          leadId: data.leadId,
          bookingId: data.bookingId ?? null,
          handledById: handlerId,
          country: data.country,
          visaType: data.visaType,
          processingSlaDays: data.processingSlaDays,
          status: data.status,
          documentChecklist: (data.documentChecklist ??
            DEFAULT_VISA_CHECKLIST) as unknown as Prisma.InputJsonValue,
          feeAmountInr: data.feeAmountInr,
          feePaidInAdvance: data.feePaidInAdvance,
          otbRequired: data.otbRequired,
          otbCleared: data.otbCleared,
          travelDate: data.travelDate ?? null,
          correctionInformedAt: data.correctionInformedAt ?? null,
          submissionDate: resolvedSubmissionDate,
          expectedDecisionDate: resolvedExpectedDecisionDate,
          embassyRemarks: data.embassyRemarks ?? null,
        },
        include: visaInclude,
      });

      const visa = enrichVisaRecord(created);
      const event = await publishCrmEvent(
        {
          entity: CrmEntity.VISA,
          action: CrmAction.CREATED,
          entityId: visa.id,
          title: `Visa file ${visa.applicationRef} opened for ${lead.customerName}`,
          detail: `${visa.country} (${visa.visaType}) • ${visa.processingSlaDays}d SLA`,
          actorName: auth.user.name,
        },
        tx,
      );

      return { visa, event };
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleRouteError(error, "POST /api/visas");
  }
}

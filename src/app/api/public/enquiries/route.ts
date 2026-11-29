import { NextResponse } from "next/server";
import {
  CrmAction,
  CrmEntity,
  InquiryType,
  LeadSource,
  LeadStatus,
  VisaStatus,
  VisaType,
  type Prisma,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getRequestClientIp } from "@/lib/rate-limit";
import { publishCrmEvent } from "@/lib/realtime/publish";
import { DEFAULT_VISA_CHECKLIST, generateRefCode } from "@/lib/utils";
import { parseJsonBody, publicEnquirySchema } from "@/lib/validations/crm";
import {
  apiError,
  enrichVisaRecord,
  handleRouteError,
  isDubaiOrUae,
  rateLimitExceededResponse,
} from "@/app/api/_helpers";

const PUBLIC_ENQUIRY_MAX = 10;
const PUBLIC_ENQUIRY_WINDOW_MS = 15 * 60_000;
const DEFAULT_VISA_FEE_INR = 7500;

export async function POST(req: Request): Promise<NextResponse> {
  const clientIp = getRequestClientIp(req);
  const rl = checkRateLimit(
    `public-enquiry:${clientIp}`,
    PUBLIC_ENQUIRY_MAX,
    PUBLIC_ENQUIRY_WINDOW_MS,
  );
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.retryAfterSec);
  }

  const parsed = await parseJsonBody(req, publicEnquirySchema);
  if (parsed.error) {
    return parsed.error;
  }
  const data = parsed.data;

  try {
    const selectedPackage = data.packageId
      ? await prisma.tourPackage.findFirst({
          where: { id: data.packageId, isActive: true },
        })
      : null;

    if (data.packageId && !selectedPackage) {
      return apiError(
        400,
        "INVALID_PACKAGE",
        "Selected tour package was not found or is no longer active.",
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const lead = await tx.lead.create({
        data: {
          referenceCode: generateRefCode("CG-LD"),
          customerName: data.customerName,
          phone: data.phone,
          whatsappNumber: data.whatsappNumber ?? data.phone,
          email: data.email ?? null,
          source: LeadSource.LANDING_PAGE,
          inquiryType: data.inquiryType,
          destinationInterest: data.destinationInterest,
          packageId: selectedPackage?.id ?? null,
          travelDate: data.travelDate ?? null,
          travelersCount: data.travelersCount,
          budgetInr: data.budgetInr ?? null,
          notes: data.notes ?? null,
          status: LeadStatus.NEW_ENQUIRY,
        },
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
            },
          },
        },
      });

      const needsDraftVisa =
        data.inquiryType === InquiryType.VISA_ONLY ||
        data.inquiryType === InquiryType.VISA_AND_PACKAGE;

      let visa = null;
      if (needsDraftVisa) {
        const destinationContext = [
          data.destinationInterest,
          selectedPackage?.destination,
          selectedPackage?.country,
        ]
          .filter(Boolean)
          .join(" ");

        const uaeMatch = isDubaiOrUae(destinationContext);
        const slaDays = uaeMatch
          ? 4
          : selectedPackage && selectedPackage.defaultVisaSlaDays > 0
            ? selectedPackage.defaultVisaSlaDays
            : 5;

        const createdVisa = await tx.visaApplication.create({
          data: {
            applicationRef: generateRefCode("CG-VS"),
            leadId: lead.id,
            country: selectedPackage?.country ?? data.destinationInterest,
            visaType: uaeMatch ? VisaType.E_VISA : VisaType.TOURIST,
            processingSlaDays: slaDays,
            status: VisaStatus.DOCUMENTS_PENDING,
            documentChecklist:
              DEFAULT_VISA_CHECKLIST as unknown as Prisma.InputJsonValue,
            feeAmountInr: DEFAULT_VISA_FEE_INR,
            feePaidInAdvance: false,
            otbRequired: uaeMatch,
            otbCleared: false,
            travelDate: data.travelDate ?? null,
          },
        });
        visa = enrichVisaRecord(createdVisa);
      }

      const event = await publishCrmEvent(
        {
          entity: CrmEntity.LEAD,
          action: CrmAction.CREATED,
          entityId: lead.id,
          title: `New landing enquiry ${lead.referenceCode} from ${lead.customerName}`,
          detail: `${lead.destinationInterest} (${lead.inquiryType.replace(/_/g, " ")}) · ${lead.travelersCount} traveler(s)${visa ? ` · Draft Visa ${visa.applicationRef}` : ""}`,
          actorName: "Public Landing Form",
        },
        tx,
      );

      return { lead, visa, event };
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleRouteError(error, "POST /api/public/enquiries");
  }
}

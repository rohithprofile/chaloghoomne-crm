import { NextResponse } from "next/server";
import { CrmAction, CrmEntity, type Prisma } from "@prisma/client";
import { requireAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { publishCrmEvent } from "@/lib/realtime/publish";
import { generateRefCode } from "@/lib/utils";
import {
  createLeadSchema,
  inquiryTypeEnum,
  leadSourceEnum,
  leadStatusEnum,
  parseJsonBody,
} from "@/lib/validations/crm";
import { apiError, handleRouteError } from "@/app/api/_helpers";

export const dynamic = "force-dynamic";

const leadListInclude = {
  package: {
    select: {
      id: true,
      title: true,
      slug: true,
      category: true,
      destination: true,
      country: true,
      durationDays: true,
      durationNights: true,
      basePriceInr: true,
      visaRequired: true,
      defaultVisaSlaDays: true,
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
  followUps: {
    where: { status: "PENDING" as const },
    orderBy: { scheduledAt: "asc" as const },
    take: 1,
    select: {
      id: true,
      channel: true,
      scheduledAt: true,
      remarks: true,
    },
  },
  visas: {
    orderBy: { createdAt: "desc" as const },
    take: 1,
    select: {
      id: true,
      applicationRef: true,
      status: true,
      otbRequired: true,
      otbCleared: true,
      travelDate: true,
    },
  },
  _count: {
    select: {
      followUps: true,
      visas: true,
      bookings: true,
    },
  },
} satisfies Prisma.LeadInclude;

export async function GET(req: Request): Promise<NextResponse> {
  const auth = await requireAdminSession();
  if (auth.error) {
    return auth.error;
  }

  try {
    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q")?.trim() ?? "";
    const rawStatus = searchParams.get("status")?.trim();
    const rawSource = searchParams.get("source")?.trim();
    const rawInquiryType = searchParams.get("inquiryType")?.trim();
    const assignedToId = searchParams.get("assignedToId")?.trim();

    const where: Prisma.LeadWhereInput = {};

    if (rawStatus) {
      const parsed = leadStatusEnum.safeParse(rawStatus);
      if (!parsed.success) {
        return apiError(400, "VALIDATION_ERROR", `Invalid lead status: ${rawStatus}`);
      }
      where.status = parsed.data;
    }

    if (rawSource) {
      const parsed = leadSourceEnum.safeParse(rawSource);
      if (!parsed.success) {
        return apiError(400, "VALIDATION_ERROR", `Invalid lead source: ${rawSource}`);
      }
      where.source = parsed.data;
    }

    if (rawInquiryType) {
      const parsed = inquiryTypeEnum.safeParse(rawInquiryType);
      if (!parsed.success) {
        return apiError(
          400,
          "VALIDATION_ERROR",
          `Invalid inquiryType: ${rawInquiryType}`,
        );
      }
      where.inquiryType = parsed.data;
    }

    if (assignedToId) {
      where.assignedToId = assignedToId;
    }

    if (q) {
      where.OR = [
        { customerName: { contains: q, mode: "insensitive" } },
        { phone: { contains: q, mode: "insensitive" } },
        { whatsappNumber: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
        { referenceCode: { contains: q, mode: "insensitive" } },
        { destinationInterest: { contains: q, mode: "insensitive" } },
      ];
    }

    const leads = await prisma.lead.findMany({
      where,
      include: leadListInclude,
      orderBy: [{ createdAt: "desc" }],
    });

    return NextResponse.json({ leads }, { status: 200 });
  } catch (error) {
    return handleRouteError(error, "GET /api/leads");
  }
}

export async function POST(req: Request): Promise<NextResponse> {
  const auth = await requireAdminSession();
  if (auth.error) {
    return auth.error;
  }

  const parsed = await parseJsonBody(req, createLeadSchema);
  if (parsed.error) {
    return parsed.error;
  }
  const data = parsed.data;

  try {
    if (data.packageId) {
      const pkgExists = await prisma.tourPackage.findUnique({
        where: { id: data.packageId },
        select: { id: true },
      });
      if (!pkgExists) {
        return apiError(400, "INVALID_PACKAGE", "Referenced tour package was not found.");
      }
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
      const lead = await tx.lead.create({
        data: {
          referenceCode: generateRefCode("CG-LD"),
          customerName: data.customerName,
          phone: data.phone,
          whatsappNumber: data.whatsappNumber ?? data.phone,
          email: data.email ?? null,
          source: data.source,
          inquiryType: data.inquiryType,
          destinationInterest: data.destinationInterest,
          travelDate: data.travelDate ?? null,
          travelersCount: data.travelersCount,
          budgetInr: data.budgetInr ?? null,
          notes: data.notes ?? null,
          status: data.status,
          packageId: data.packageId ?? null,
          assignedToId: assigneeId,
        },
        include: leadListInclude,
      });

      const event = await publishCrmEvent(
        {
          entity: CrmEntity.LEAD,
          action: CrmAction.CREATED,
          entityId: lead.id,
          title: `Lead ${lead.referenceCode} created for ${lead.customerName}`,
          detail: `${lead.destinationInterest} • ${lead.source}`,
          actorName: auth.user.name,
        },
        tx,
      );

      return { lead, event };
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleRouteError(error, "POST /api/leads");
  }
}

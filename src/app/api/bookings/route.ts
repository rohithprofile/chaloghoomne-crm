import { NextResponse } from "next/server";
import { CrmAction, CrmEntity, LeadStatus, type Prisma } from "@prisma/client";
import { requireAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { publishCrmEvent } from "@/lib/realtime/publish";
import { formatInr, generateRefCode } from "@/lib/utils";
import {
  bookingStatusEnum,
  createBookingSchema,
  parseJsonBody,
  paymentStatusEnum,
} from "@/lib/validations/crm";
import {
  apiError,
  derivePaymentStatus,
  handleRouteError,
} from "@/app/api/_helpers";

export const dynamic = "force-dynamic";

const bookingInclude = {
  lead: {
    select: {
      id: true,
      referenceCode: true,
      customerName: true,
      phone: true,
      whatsappNumber: true,
      email: true,
      status: true,
    },
  },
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
      imageUrl: true,
    },
  },
  visas: {
    select: {
      id: true,
      applicationRef: true,
      status: true,
      country: true,
    },
  },
} satisfies Prisma.BookingInclude;

export async function GET(req: Request): Promise<NextResponse> {
  const auth = await requireAdminSession();
  if (auth.error) {
    return auth.error;
  }

  try {
    const { searchParams } = new URL(req.url);
    const rawBookingStatus = searchParams.get("bookingStatus")?.trim();
    const rawPaymentStatus = searchParams.get("paymentStatus")?.trim();
    const leadId = searchParams.get("leadId")?.trim();
    const q = searchParams.get("q")?.trim();

    const where: Prisma.BookingWhereInput = {};

    if (rawBookingStatus) {
      const parsed = bookingStatusEnum.safeParse(rawBookingStatus);
      if (!parsed.success) {
        return apiError(
          400,
          "VALIDATION_ERROR",
          `Invalid bookingStatus: ${rawBookingStatus}`,
        );
      }
      where.bookingStatus = parsed.data;
    }

    if (rawPaymentStatus) {
      const parsed = paymentStatusEnum.safeParse(rawPaymentStatus);
      if (!parsed.success) {
        return apiError(
          400,
          "VALIDATION_ERROR",
          `Invalid paymentStatus: ${rawPaymentStatus}`,
        );
      }
      where.paymentStatus = parsed.data;
    }

    if (leadId) {
      where.leadId = leadId;
    }

    if (q) {
      where.OR = [
        { bookingRef: { contains: q, mode: "insensitive" } },
        { lead: { customerName: { contains: q, mode: "insensitive" } } },
        { lead: { referenceCode: { contains: q, mode: "insensitive" } } },
        { package: { title: { contains: q, mode: "insensitive" } } },
        { package: { destination: { contains: q, mode: "insensitive" } } },
      ];
    }

    const bookings = await prisma.booking.findMany({
      where,
      include: bookingInclude,
      orderBy: [{ createdAt: "desc" }],
    });

    return NextResponse.json({ bookings }, { status: 200 });
  } catch (error) {
    return handleRouteError(error, "GET /api/bookings");
  }
}

export async function POST(req: Request): Promise<NextResponse> {
  const auth = await requireAdminSession();
  if (auth.error) {
    return auth.error;
  }

  const parsed = await parseJsonBody(req, createBookingSchema);
  if (parsed.error) {
    return parsed.error;
  }
  const data = parsed.data;

  try {
    const [lead, pkg] = await Promise.all([
      prisma.lead.findUnique({
        where: { id: data.leadId },
        select: { id: true, customerName: true, referenceCode: true },
      }),
      prisma.tourPackage.findUnique({
        where: { id: data.packageId },
        select: { id: true, title: true },
      }),
    ]);

    if (!lead) {
      return apiError(404, "NOT_FOUND", `Lead not found: ${data.leadId}`);
    }
    if (!pkg) {
      return apiError(404, "NOT_FOUND", `Tour package not found: ${data.packageId}`);
    }

    const paymentStatus = derivePaymentStatus(
      data.paidAmountInr,
      data.totalAmountInr,
      data.paymentStatus,
    );

    const result = await prisma.$transaction(async (tx) => {
      const booking = await tx.booking.create({
        data: {
          bookingRef: generateRefCode("CG-BK"),
          leadId: data.leadId,
          packageId: data.packageId,
          travelStartDate: data.travelStartDate,
          travelEndDate: data.travelEndDate,
          travelersCount: data.travelersCount,
          totalAmountInr: data.totalAmountInr,
          paidAmountInr: data.paidAmountInr,
          paymentStatus,
          bookingStatus: data.bookingStatus,
          specialRequests: data.specialRequests ?? null,
        },
        include: bookingInclude,
      });

      await tx.lead.update({
        where: { id: data.leadId },
        data: {
          status: LeadStatus.BOOKED,
          packageId: data.packageId,
        },
      });

      const event = await publishCrmEvent(
        {
          entity: CrmEntity.BOOKING,
          action: CrmAction.CREATED,
          entityId: booking.id,
          title: `Confirmed booking ${booking.bookingRef} for ${lead.customerName}`,
          detail: `${pkg.title} · Total ${formatInr(booking.totalAmountInr)} (${booking.paymentStatus})`,
          actorName: auth.user.name,
        },
        tx,
      );

      return { booking, event };
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleRouteError(error, "POST /api/bookings");
  }
}

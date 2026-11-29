import { NextResponse } from "next/server";
import { CrmAction, CrmEntity, PaymentStatus, type Prisma } from "@prisma/client";
import { requireAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { publishCrmEvent } from "@/lib/realtime/publish";
import { formatInr } from "@/lib/utils";
import { parseJsonBody, updateBookingSchema } from "@/lib/validations/crm";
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
    const booking = await prisma.booking.findUnique({
      where: { id },
      include: bookingInclude,
    });

    if (!booking) {
      return apiError(404, "NOT_FOUND", `Booking not found: ${id}`);
    }

    return NextResponse.json({ booking }, { status: 200 });
  } catch (error) {
    return handleRouteError(error, "GET /api/bookings/[id]");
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

  const parsed = await parseJsonBody(req, updateBookingSchema);
  if (parsed.error) {
    return parsed.error;
  }
  const data = parsed.data;

  try {
    const { id } = await context.params;
    const existing = await prisma.booking.findUnique({
      where: { id },
      include: {
        lead: {
          select: { customerName: true },
        },
      },
    });

    if (!existing) {
      return apiError(404, "NOT_FOUND", `Booking not found: ${id}`);
    }

    const nextStart = data.travelStartDate ?? existing.travelStartDate;
    const nextEnd = data.travelEndDate ?? existing.travelEndDate;
    if (nextEnd < nextStart) {
      return apiError(
        400,
        "VALIDATION_ERROR",
        "Travel end date cannot be earlier than start date.",
      );
    }

    const nextTotal = data.totalAmountInr ?? existing.totalAmountInr;
    const nextPaid = data.paidAmountInr ?? existing.paidAmountInr;
    if (nextPaid > nextTotal) {
      return apiError(
        400,
        "VALIDATION_ERROR",
        "Paid amount cannot exceed total booking amount.",
      );
    }

    const amountsChanged =
      data.paidAmountInr !== undefined || data.totalAmountInr !== undefined;

    let nextPaymentStatus: PaymentStatus;
    if (data.paymentStatus === PaymentStatus.REFUNDED) {
      nextPaymentStatus = PaymentStatus.REFUNDED;
    } else if (amountsChanged) {
      nextPaymentStatus = derivePaymentStatus(
        nextPaid,
        nextTotal,
        data.paymentStatus,
      );
    } else {
      nextPaymentStatus = data.paymentStatus ?? existing.paymentStatus;
    }

    const result = await prisma.$transaction(async (tx) => {
      const booking = await tx.booking.update({
        where: { id },
        data: {
          ...(data.travelStartDate !== undefined
            ? { travelStartDate: data.travelStartDate }
            : {}),
          ...(data.travelEndDate !== undefined
            ? { travelEndDate: data.travelEndDate }
            : {}),
          ...(data.travelersCount !== undefined
            ? { travelersCount: data.travelersCount }
            : {}),
          ...(data.totalAmountInr !== undefined
            ? { totalAmountInr: data.totalAmountInr }
            : {}),
          ...(data.paidAmountInr !== undefined
            ? { paidAmountInr: data.paidAmountInr }
            : {}),
          paymentStatus: nextPaymentStatus,
          ...(data.bookingStatus !== undefined
            ? { bookingStatus: data.bookingStatus }
            : {}),
          ...(data.specialRequests !== undefined
            ? { specialRequests: data.specialRequests }
            : {}),
        },
        include: bookingInclude,
      });

      const event = await publishCrmEvent(
        {
          entity: CrmEntity.BOOKING,
          action: CrmAction.UPDATED,
          entityId: booking.id,
          title: `Updated booking ${booking.bookingRef} for ${existing.lead.customerName}`,
          detail: `${booking.bookingStatus} · Paid ${formatInr(booking.paidAmountInr)} / ${formatInr(booking.totalAmountInr)} (${booking.paymentStatus})`,
          actorName: auth.user.name,
        },
        tx,
      );

      return { booking, event };
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return handleRouteError(error, "PATCH /api/bookings/[id]");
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
    const existing = await prisma.booking.findUnique({
      where: { id },
      include: {
        lead: {
          select: { customerName: true },
        },
      },
    });

    if (!existing) {
      return apiError(404, "NOT_FOUND", `Booking not found: ${id}`);
    }

    const result = await prisma.$transaction(async (tx) => {
      await tx.booking.delete({ where: { id } });

      const event = await publishCrmEvent(
        {
          entity: CrmEntity.BOOKING,
          action: CrmAction.DELETED,
          entityId: id,
          title: `Cancelled/removed booking ${existing.bookingRef}`,
          detail: existing.lead.customerName,
          actorName: auth.user.name,
        },
        tx,
      );

      return { deletedId: id, event };
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return handleRouteError(error, "DELETE /api/bookings/[id]");
  }
}

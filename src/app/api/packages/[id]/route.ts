import { NextResponse } from "next/server";
import { CrmAction, CrmEntity } from "@prisma/client";
import { requireAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { publishCrmEvent } from "@/lib/realtime/publish";
import { formatInr } from "@/lib/utils";
import { parseJsonBody, updatePackageSchema } from "@/lib/validations/crm";
import { apiError, handleRouteError } from "@/app/api/_helpers";

export const dynamic = "force-dynamic";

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
    const pkg = await prisma.tourPackage.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            leads: true,
            bookings: true,
          },
        },
      },
    });

    if (!pkg) {
      return apiError(404, "NOT_FOUND", `Tour package not found: ${id}`);
    }

    return NextResponse.json({ package: pkg }, { status: 200 });
  } catch (error) {
    return handleRouteError(error, "GET /api/packages/[id]");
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

  const parsed = await parseJsonBody(req, updatePackageSchema);
  if (parsed.error) {
    return parsed.error;
  }
  const data = parsed.data;

  try {
    const { id } = await context.params;
    const existing = await prisma.tourPackage.findUnique({
      where: { id },
      select: { id: true, title: true },
    });

    if (!existing) {
      return apiError(404, "NOT_FOUND", `Tour package not found: ${id}`);
    }

    const result = await prisma.$transaction(async (tx) => {
      const updated = await tx.tourPackage.update({
        where: { id },
        data: {
          ...(data.title !== undefined ? { title: data.title } : {}),
          ...(data.slug !== undefined ? { slug: data.slug } : {}),
          ...(data.category !== undefined ? { category: data.category } : {}),
          ...(data.destination !== undefined
            ? { destination: data.destination }
            : {}),
          ...(data.country !== undefined ? { country: data.country } : {}),
          ...(data.durationDays !== undefined
            ? { durationDays: data.durationDays }
            : {}),
          ...(data.durationNights !== undefined
            ? { durationNights: data.durationNights }
            : {}),
          ...(data.basePriceInr !== undefined
            ? { basePriceInr: data.basePriceInr }
            : {}),
          ...(data.visaRequired !== undefined
            ? { visaRequired: data.visaRequired }
            : {}),
          ...(data.defaultVisaSlaDays !== undefined
            ? { defaultVisaSlaDays: data.defaultVisaSlaDays }
            : {}),
          ...(data.inclusions !== undefined ? { inclusions: data.inclusions } : {}),
          ...(data.itineraryHighlights !== undefined
            ? { itineraryHighlights: data.itineraryHighlights }
            : {}),
          ...(data.imageUrl !== undefined ? { imageUrl: data.imageUrl } : {}),
          ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
        },
        include: {
          _count: {
            select: {
              leads: true,
              bookings: true,
            },
          },
        },
      });

      const event = await publishCrmEvent(
        {
          entity: CrmEntity.PACKAGE,
          action: CrmAction.UPDATED,
          entityId: updated.id,
          title: `Updated package ${updated.title}`,
          detail: `${formatInr(updated.basePriceInr)} · ${updated.isActive ? "Active" : "Inactive"}`,
          actorName: auth.user.name,
        },
        tx,
      );

      return { package: updated, event };
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return handleRouteError(error, "PATCH /api/packages/[id]");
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
    const existing = await prisma.tourPackage.findUnique({
      where: { id },
      select: {
        id: true,
        title: true,
        _count: { select: { bookings: true } },
      },
    });

    if (!existing) {
      return apiError(404, "NOT_FOUND", `Tour package not found: ${id}`);
    }

    if (existing._count.bookings > 0) {
      return apiError(
        409,
        "PACKAGE_HAS_BOOKINGS",
        "Cannot delete a tour package that has existing bookings. Mark it inactive instead.",
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      await tx.tourPackage.delete({ where: { id } });

      const event = await publishCrmEvent(
        {
          entity: CrmEntity.PACKAGE,
          action: CrmAction.DELETED,
          entityId: id,
          title: `Deleted package ${existing.title}`,
          actorName: auth.user.name,
        },
        tx,
      );

      return { deletedId: id, event };
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return handleRouteError(error, "DELETE /api/packages/[id]");
  }
}

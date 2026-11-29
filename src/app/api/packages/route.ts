import { NextResponse } from "next/server";
import { CrmAction, CrmEntity, type Prisma } from "@prisma/client";
import { requireAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { publishCrmEvent } from "@/lib/realtime/publish";
import { formatInr } from "@/lib/utils";
import {
  createPackageSchema,
  packageCategoryEnum,
  parseJsonBody,
} from "@/lib/validations/crm";
import { apiError, handleRouteError } from "@/app/api/_helpers";

export const dynamic = "force-dynamic";

export async function GET(req: Request): Promise<NextResponse> {
  const auth = await requireAdminSession();
  if (auth.error) {
    return auth.error;
  }

  try {
    const { searchParams } = new URL(req.url);
    const rawCategory = searchParams.get("category")?.trim();
    const activeOnly = searchParams.get("activeOnly") === "true";
    const q = searchParams.get("q")?.trim();

    const where: Prisma.TourPackageWhereInput = {};

    if (rawCategory) {
      const parsed = packageCategoryEnum.safeParse(rawCategory);
      if (!parsed.success) {
        return apiError(
          400,
          "VALIDATION_ERROR",
          `Invalid package category: ${rawCategory}`,
        );
      }
      where.category = parsed.data;
    }

    if (activeOnly) {
      where.isActive = true;
    }

    if (q) {
      where.OR = [
        { title: { contains: q, mode: "insensitive" } },
        { destination: { contains: q, mode: "insensitive" } },
        { country: { contains: q, mode: "insensitive" } },
        { slug: { contains: q, mode: "insensitive" } },
      ];
    }

    const packages = await prisma.tourPackage.findMany({
      where,
      include: {
        _count: {
          select: {
            leads: true,
            bookings: true,
          },
        },
      },
      orderBy: [{ isActive: "desc" }, { category: "asc" }, { createdAt: "desc" }],
    });

    return NextResponse.json({ packages }, { status: 200 });
  } catch (error) {
    return handleRouteError(error, "GET /api/packages");
  }
}

export async function POST(req: Request): Promise<NextResponse> {
  const auth = await requireAdminSession();
  if (auth.error) {
    return auth.error;
  }

  const parsed = await parseJsonBody(req, createPackageSchema);
  if (parsed.error) {
    return parsed.error;
  }
  const data = parsed.data;

  try {
    const result = await prisma.$transaction(async (tx) => {
      const created = await tx.tourPackage.create({
        data: {
          title: data.title,
          slug: data.slug,
          category: data.category,
          destination: data.destination,
          country: data.country,
          durationDays: data.durationDays,
          durationNights: data.durationNights,
          basePriceInr: data.basePriceInr,
          visaRequired: data.visaRequired,
          defaultVisaSlaDays: data.defaultVisaSlaDays,
          inclusions: data.inclusions,
          itineraryHighlights: data.itineraryHighlights,
          imageUrl: data.imageUrl,
          isActive: data.isActive,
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
          action: CrmAction.CREATED,
          entityId: created.id,
          title: `Created tour package ${created.title}`,
          detail: `${created.destination} • ${formatInr(created.basePriceInr)}`,
          actorName: auth.user.name,
        },
        tx,
      );

      return { package: created, event };
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleRouteError(error, "POST /api/packages");
  }
}

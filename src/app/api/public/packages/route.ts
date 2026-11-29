import { NextResponse } from "next/server";
import { PackageCategory } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handleRouteError } from "@/app/api/_helpers";

export const dynamic = "force-dynamic";

export async function GET(req: Request): Promise<NextResponse> {
  try {
    const { searchParams } = new URL(req.url);
    const rawCategory = searchParams.get("category")?.trim().toUpperCase();
    const categoryFilter =
      rawCategory === PackageCategory.DOMESTIC ||
      rawCategory === PackageCategory.INTERNATIONAL
        ? rawCategory
        : undefined;

    const packages = await prisma.tourPackage.findMany({
      where: {
        isActive: true,
        ...(categoryFilter ? { category: categoryFilter } : {}),
      },
      orderBy: [{ category: "asc" }, { createdAt: "desc" }],
    });

    return NextResponse.json({ packages }, { status: 200 });
  } catch (error) {
    return handleRouteError(error, "GET /api/public/packages");
  }
}

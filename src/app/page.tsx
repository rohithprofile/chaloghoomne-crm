import { LandingExperience } from "@/components/landing/LandingExperience";
import type { PublicTourPackage } from "@/components/landing/types";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [rawPackages, sessionUser] = await Promise.all([
    prisma.tourPackage.findMany({
      where: { isActive: true },
      orderBy: [{ category: "asc" }, { createdAt: "desc" }],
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
        inclusions: true,
        itineraryHighlights: true,
        imageUrl: true,
      },
    }),
    getSessionUser().catch(() => null),
  ]);

  const packages: PublicTourPackage[] = rawPackages.map((pkg) => ({
    id: pkg.id,
    title: pkg.title,
    slug: pkg.slug,
    category: pkg.category,
    destination: pkg.destination,
    country: pkg.country,
    durationDays: pkg.durationDays,
    durationNights: pkg.durationNights,
    basePriceInr: pkg.basePriceInr,
    visaRequired: pkg.visaRequired,
    defaultVisaSlaDays: pkg.defaultVisaSlaDays,
    inclusions: pkg.inclusions,
    itineraryHighlights: pkg.itineraryHighlights,
    imageUrl: pkg.imageUrl,
  }));

  return <LandingExperience packages={packages} sessionUser={sessionUser} />;
}

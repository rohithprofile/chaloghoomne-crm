"use client";

import { motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  FileCheck2,
  Globe,
  MapPin,
  Sparkles,
} from "lucide-react";
import Image from "next/image";
import { useMemo, useState } from "react";
import {
  Card,
  RiseTitle,
  Seg,
  StatusPill,
} from "@/components/ui/fernly-primitives";
import { formatInr } from "@/lib/utils";
import type { PublicTourPackage } from "./types";

export interface PackageShowcaseProps {
  packages: PublicTourPackage[];
  selectedPackageId: string;
  onSelectPackage: (pkg: PublicTourPackage) => void;
}

type CategoryFilter = "ALL" | "INTERNATIONAL" | "DOMESTIC";

export function PackageShowcase({
  packages,
  selectedPackageId,
  onSelectPackage,
}: PackageShowcaseProps) {
  const prefersReduced = useReducedMotion();
  const [filter, setFilter] = useState<CategoryFilter>("ALL");

  const counts = useMemo(() => {
    const intl = packages.filter((p) => p.category === "INTERNATIONAL").length;
    const dom = packages.filter((p) => p.category === "DOMESTIC").length;
    return { all: packages.length, intl, dom };
  }, [packages]);

  const filtered = useMemo(() => {
    if (filter === "ALL") return packages;
    return packages.filter((p) => p.category === filter);
  }, [packages, filter]);

  return (
    <section
      id="packages"
      className="scroll-mt-20 border-b border-[var(--fy-line)] bg-[var(--fy-panel)]/55 py-16 sm:py-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--fy-a)]">
              <Globe className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Curated Portfolio · Live PostgreSQL Inventory</span>
            </div>
            <RiseTitle
              as="h2"
              className="text-3xl font-extrabold tracking-tight text-[var(--fy-ink)] sm:text-4xl"
            >
              International &amp; Domestic Escapes
            </RiseTitle>
            <p className="max-w-2xl text-sm text-[var(--fy-muted)] sm:text-base">
              Transparent INR pricing with verified inclusions and built-in visa
              SLA routing. Pick any route below to pre-fill your live enquiry.
            </p>
          </div>

          <Seg<CategoryFilter>
            layoutId="landing-pkg-filter"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "ALL", label: "All Escapes", count: counts.all },
              { value: "INTERNATIONAL", label: "International", count: counts.intl },
              { value: "DOMESTIC", label: "Domestic", count: counts.dom },
            ]}
          />
        </div>

        {filtered.length === 0 ? (
          <Card className="mt-8 p-10 text-center">
            <p className="text-sm font-medium text-[var(--fy-muted)]">
              No active packages found in this category yet. Use the Enquiry
              Builder below for a custom itinerary quote.
            </p>
          </Card>
        ) : (
          <div className="mt-9 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((pkg, idx) => {
              const isSelected = selectedPackageId === pkg.id;
              const topInclusions = pkg.inclusions.slice(0, 3);
              const extraCount = Math.max(0, pkg.inclusions.length - 3);

              return (
                <motion.article
                  key={pkg.id}
                  layout={!prefersReduced}
                  initial={prefersReduced ? false : { opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{
                    duration: 0.35,
                    delay: prefersReduced ? 0 : Math.min(idx * 0.05, 0.25),
                  }}
                  className="flex"
                >
                  <Card
                    variant="interactive"
                    padding="none"
                    className={`flex w-full flex-col overflow-hidden transition-all ${
                      isSelected
                        ? "border-[var(--fy-a)] ring-2 ring-[var(--fy-a)]/25"
                        : ""
                    }`}
                  >
                    <div className="group relative aspect-[16/10] w-full overflow-hidden bg-[var(--fy-panel)]">
                      <Image
                        src={pkg.imageUrl}
                        alt={`${pkg.title} in ${pkg.destination}`}
                        fill
                        className="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/25" />

                      <div className="absolute inset-x-3.5 top-3.5 flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-md ring-1 ring-white/15">
                          {pkg.category === "INTERNATIONAL"
                            ? "International"
                            : "Domestic India"}
                        </span>

                        {pkg.visaRequired ? (
                          <StatusPill
                            tone="info"
                            icon={<FileCheck2 className="h-3 w-3" strokeWidth={1.75} />}
                            className="backdrop-blur-md"
                          >
                            Visa Required · {pkg.defaultVisaSlaDays} Days SLA
                          </StatusPill>
                        ) : (
                          <StatusPill
                            tone="success"
                            icon={<Sparkles className="h-3 w-3" strokeWidth={1.75} />}
                            className="backdrop-blur-md"
                          >
                            No Visa · Direct Escape
                          </StatusPill>
                        )}
                      </div>

                      <div className="absolute bottom-3 left-3.5 right-3.5 flex items-center justify-between gap-2 text-white">
                        <span className="inline-flex items-center gap-1.5 truncate text-xs font-semibold">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-300" strokeWidth={1.75} />
                          <span className="truncate">
                            {pkg.destination}, {pkg.country}
                          </span>
                        </span>
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-sm fy-nums">
                          <Calendar className="h-3 w-3" strokeWidth={1.75} />
                          {pkg.durationDays}D / {pkg.durationNights}N
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-1 flex-col justify-between p-5">
                      <div>
                        <h3 className="text-lg font-bold leading-snug tracking-tight text-[var(--fy-ink)]">
                          {pkg.title}
                        </h3>

                        <div className="mt-3 flex items-baseline justify-between gap-2 rounded-2xl border border-[var(--fy-line)] bg-[var(--fy-panel)] px-3.5 py-2.5">
                          <div>
                            <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--fy-muted)]">
                              Starting From
                            </span>
                            <div className="text-xl font-extrabold text-[var(--fy-ink)] fy-nums">
                              {formatInr(pkg.basePriceInr)}
                            </div>
                          </div>
                          <span className="text-xs font-medium text-[var(--fy-muted)]">
                            per traveler
                          </span>
                        </div>

                        <ul className="mt-4 space-y-2">
                          {topInclusions.map((inc, i) => (
                            <li
                              key={`${pkg.id}-inc-${i}`}
                              className="flex items-start gap-2 text-xs leading-relaxed text-[var(--fy-ink-2)]"
                            >
                              <CheckCircle2
                                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--fy-a)]"
                                strokeWidth={1.75}
                              />
                              <span>{inc}</span>
                            </li>
                          ))}
                        </ul>

                        {extraCount > 0 && (
                          <p className="mt-2 pl-5 text-[11px] font-medium text-[var(--fy-muted)]">
                            +{extraCount} more inclusions &amp;{" "}
                            {pkg.itineraryHighlights.length}-step itinerary
                          </p>
                        )}
                      </div>

                      <div className="mt-5 pt-4 border-t border-[var(--fy-line)]">
                        <button
                          type="button"
                          onClick={() => onSelectPackage(pkg)}
                          className={`w-full h-10 px-4 text-xs sm:text-[13px] ${
                            isSelected ? "fy-primary" : "fy-ghost font-semibold hover:border-[var(--fy-a)] hover:text-[var(--fy-a)]"
                          }`}
                        >
                          <span>
                            {isSelected
                              ? "Selected · Scroll to Enquiry"
                              : "Select Package to Enquire"}
                          </span>
                          <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                        </button>
                      </div>
                    </div>
                  </Card>
                </motion.article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

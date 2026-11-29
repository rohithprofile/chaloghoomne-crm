"use client";

import { motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  ArrowUpRight,
  Clock,
  Compass,
  FileCheck2,
  RotateCcw,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import {
  Card,
  CountUp,
  Highlight,
  Magnetic,
  RiseTitle,
  StatusPill,
} from "@/components/ui/fernly-primitives";
import {
  VisaDocumentFolder,
  type VisaFolderDocument,
} from "@/components/ui/icon-folder";
import type { AuthUser } from "@/types/crm";
import { NEXT_DOC_STATUS, SAMPLE_VISA_PACK_DOCS } from "./types";

export interface LandingHeroProps {
  packageCount: number;
  sessionUser: AuthUser | null;
  onStartEnquiry: () => void;
  onStartVisaOnly: () => void;
}

const FLOATING_SIGNALS = [
  {
    id: "dubai-sla",
    label: "Dubai 30D E-Visa · 3-4 Working Days",
    icon: Clock,
    tone: "success" as const,
    offsetY: -3,
    delay: 0.12,
  },
  {
    id: "shield-48h",
    label: "48h Pre-Travel Correction Shield",
    icon: ShieldAlert,
    tone: "warn" as const,
    offsetY: 3,
    delay: 0.2,
  },
  {
    id: "gemini-sync",
    label: "Gemini AI Concierge Sync",
    icon: Sparkles,
    tone: "info" as const,
    offsetY: -2,
    delay: 0.28,
  },
] as const;

export function LandingHero({
  packageCount,
  sessionUser,
  onStartEnquiry,
  onStartVisaOnly,
}: LandingHeroProps) {
  const prefersReduced = useReducedMotion();
  const [sampleDocs, setSampleDocs] = useState<VisaFolderDocument[]>(
    SAMPLE_VISA_PACK_DOCS,
  );

  const handleToggleSampleDoc = (key: string) => {
    setSampleDocs((prev) =>
      prev.map((doc) =>
        doc.key === key
          ? { ...doc, status: NEXT_DOC_STATUS[doc.status] }
          : doc,
      ),
    );
  };

  const handleResetDocs = () => {
    setSampleDocs(SAMPLE_VISA_PACK_DOCS);
  };

  const verifiedCount = sampleDocs.filter((d) => d.status === "VERIFIED").length;

  return (
    <section className="relative overflow-hidden border-b border-[var(--fy-line)] pb-16 pt-10 sm:pb-24 sm:pt-14">
      {/* Subtle 21st.dev Radial Emerald Daylight Glow + Editorial Grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 78% 54% at 50% -10%, color-mix(in srgb, var(--fy-a) 18%, transparent), transparent 72%)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.36]"
        style={{
          backgroundImage:
            "linear-gradient(to right, var(--fy-line) 1px, transparent 1px), linear-gradient(to bottom, var(--fy-line) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
          maskImage:
            "radial-gradient(ellipse 85% 65% at 50% 20%, #000 35%, transparent 100%)",
        }}
      />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Editorial Column */}
          <div className="space-y-6 lg:col-span-7 lg:pt-2">
            <motion.div
              initial={prefersReduced ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="inline-flex items-center gap-2 rounded-full border border-[var(--fy-line-strong)] bg-[var(--fy-card)] px-3.5 py-1.5 text-xs font-semibold text-[var(--fy-ink)] shadow-[var(--fy-shadow)]"
            >
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--fy-a)] opacity-70" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[var(--fy-a)]" />
              </span>
              <Compass className="h-3.5 w-3.5 text-[var(--fy-a)]" strokeWidth={1.75} />
              <span>New Delhi · B2B &amp; Direct Visa Concierge</span>
            </motion.div>

            <RiseTitle
              as="h1"
              delay={0.05}
              className="text-4xl font-extrabold leading-[1.06] tracking-tight text-[var(--fy-ink)] sm:text-5xl lg:text-[3.35rem]"
            >
              Express Visas &amp; Curated Tours,{" "}
              <Highlight
                tone="accent"
                className="mt-1 inline-flex rounded-2xl px-3 py-0.5 sm:mt-0"
              >
                Tracked in Real Time
              </Highlight>
            </RiseTitle>

            <motion.p
              initial={prefersReduced ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.1 }}
              className="max-w-2xl text-base leading-relaxed text-[var(--fy-muted)] sm:text-lg"
            >
              From 3-4 working day Dubai E-Visas backed by our 48-hour correction
              shield to handcrafted Kashmir, Kerala, Bali, and Europe escapes. Every
              request routes straight to our Shahpur Jat travel desk with instant
              reference tracking.
            </motion.p>

            {/* Floating Live Signal Pills */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {FLOATING_SIGNALS.map((signal) => {
                const Icon = signal.icon;
                return (
                  <motion.div
                    key={signal.id}
                    initial={prefersReduced ? false : { opacity: 0, y: 10 }}
                    animate={
                      prefersReduced
                        ? { opacity: 1 }
                        : {
                            opacity: 1,
                            y: [0, signal.offsetY, 0],
                          }
                    }
                    transition={{
                      opacity: { duration: 0.35, delay: signal.delay },
                      y: {
                        duration: 4.2,
                        repeat: Infinity,
                        repeatType: "mirror",
                        ease: "easeInOut",
                        delay: signal.delay,
                      },
                    }}
                    whileHover={prefersReduced ? undefined : { y: -3, scale: 1.02 }}
                  >
                    <StatusPill
                      tone={signal.tone}
                      icon={<Icon className="h-3.5 w-3.5" strokeWidth={1.75} />}
                      className="px-3 py-1.5 text-xs shadow-sm"
                    >
                      {signal.label}
                    </StatusPill>
                  </motion.div>
                );
              })}
            </div>

            {/* Dual Magnetic CTAs */}
            <motion.div
              initial={prefersReduced ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.18 }}
              className="flex flex-wrap items-center gap-3 pt-2"
            >
              <Magnetic>
                <button
                  type="button"
                  onClick={onStartEnquiry}
                  className="fy-primary h-12 px-6 text-sm"
                >
                  <span>Submit Visa / Tour Enquiry</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                </button>
              </Magnetic>

              <Magnetic strength={4}>
                <Link
                  href={sessionUser ? "/dashboard" : "/login"}
                  className="fy-ghost h-12 px-5 text-sm font-semibold"
                >
                  <span>Open Admin CRM</span>
                  <ArrowUpRight className="h-4 w-4 text-[var(--fy-a)]" strokeWidth={1.75} />
                </Link>
              </Magnetic>
            </motion.div>

            {/* Editorial Telemetry Metrics */}
            <motion.div
              initial={prefersReduced ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.24 }}
              className="grid grid-cols-2 gap-3 pt-4 sm:grid-cols-4"
            >
              <div className="rounded-2xl border border-[var(--fy-line)] bg-[var(--fy-card)]/90 px-4 py-3 shadow-sm">
                <div className="text-xl font-extrabold text-[var(--fy-ink)] fy-nums">
                  <CountUp value={packageCount} />
                </div>
                <div className="mt-0.5 text-[11px] font-medium text-[var(--fy-muted)]">
                  Active Escapes
                </div>
              </div>
              <div className="rounded-2xl border border-[var(--fy-line)] bg-[var(--fy-card)]/90 px-4 py-3 shadow-sm">
                <div className="text-xl font-extrabold text-[var(--fy-ink)] fy-nums">
                  3-4 Days
                </div>
                <div className="mt-0.5 text-[11px] font-medium text-[var(--fy-muted)]">
                  Dubai Normal SLA
                </div>
              </div>
              <div className="rounded-2xl border border-[var(--fy-line)] bg-[var(--fy-card)]/90 px-4 py-3 shadow-sm">
                <div className="text-xl font-extrabold text-[var(--fy-ink)] fy-nums">
                  48 Hours
                </div>
                <div className="mt-0.5 text-[11px] font-medium text-[var(--fy-muted)]">
                  Correction Cutoff
                </div>
              </div>
              <div className="rounded-2xl border border-[var(--fy-line)] bg-[var(--fy-card)]/90 px-4 py-3 shadow-sm">
                <div className="text-xl font-extrabold text-[var(--fy-a)] fy-nums">
                  Live SSE
                </div>
                <div className="mt-0.5 text-[11px] font-medium text-[var(--fy-muted)]">
                  Concierge Sync
                </div>
              </div>
            </motion.div>
          </div>

          {/* Right Visual Showcase Column */}
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.48, delay: 0.14 }}
            className="space-y-5 lg:col-span-5"
          >
            {/* Editorial Atelier Showcase Card */}
            <Card padding="none" className="overflow-hidden">
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-[var(--fy-panel)]">
                <Image
                  src="/images/hero-travel-atelier.png"
                  alt="ChaloGhoomne Warm Travel Atelier curated journeys and visa concierge"
                  fill
                  priority
                  className="object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                <div className="absolute left-3.5 top-3.5 inline-flex items-center gap-1.5 rounded-full bg-black/55 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-md ring-1 ring-white/15">
                  <FileCheck2 className="h-3.5 w-3.5 text-emerald-300" strokeWidth={1.75} />
                  <span>Shahpur Jat Desk · New Delhi</span>
                </div>
                <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4 text-white">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-emerald-200">
                      Direct &amp; B2B Operations
                    </p>
                    <p className="mt-0.5 text-sm font-bold sm:text-base">
                      Handcrafted Holidays &amp; Verified Visa Packs
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold text-white ring-1 ring-white/20 backdrop-blur-sm fy-nums">
                    CG-LD / CG-VS
                  </span>
                </div>
              </div>
            </Card>

            {/* Interactive 5-Document Visa Pack Folder */}
            <Card id="visa-desk" variant="panel" padding="md" className="scroll-mt-24">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--fy-a)]">
                    Interactive Visa Pack Preview
                  </span>
                  <h2 className="text-base font-bold tracking-tight text-[var(--fy-ink)]">
                    Hover or Tap to Inspect 5-Doc Visa Checklist
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={handleResetDocs}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--fy-line)] bg-[var(--fy-card)] px-2.5 py-1 text-[11px] font-medium text-[var(--fy-muted)] transition-colors hover:text-[var(--fy-ink)] cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" strokeWidth={1.75} />
                  <span>Reset</span>
                </button>
              </div>

              <VisaDocumentFolder
                title="Dubai 30D Tourist E-Visa Pack"
                subtitle="Tap any card inside to cycle Missing -> Received -> Verified"
                documents={sampleDocs}
                interactive
                onToggleDoc={handleToggleSampleDoc}
              />

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--fy-line)] pt-3">
                <span className="text-xs text-[var(--fy-muted)] fy-nums">
                  {verifiedCount} of {sampleDocs.length} sample checks verified
                </span>
                <button
                  type="button"
                  onClick={onStartVisaOnly}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--fy-a)] hover:underline cursor-pointer"
                >
                  <span>Start Express Visa-Only Request</span>
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                </button>
              </div>
            </Card>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

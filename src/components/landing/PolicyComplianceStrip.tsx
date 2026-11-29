"use client";

import { motion, useReducedMotion } from "motion/react";
import {
  AlertTriangle,
  Building2,
  Clock,
  FileCheck2,
  Landmark,
  Mail,
  MapPin,
  Phone,
  Plane,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { Card, ChaloLogo, RiseTitle, StatusPill } from "@/components/ui/fernly-primitives";
import { CHALO_OFFICE, CHALO_VISA_POLICIES } from "./types";

const POLICY_ICONS = {
  "dubai-sla": Clock,
  "embassy-fee": Landmark,
  "doc-authenticity": FileCheck2,
  "blacklist-hold": ShieldAlert,
  "correction-48h": AlertTriangle,
  "otb-exclusion": Plane,
} as const;

export function PolicyComplianceStrip() {
  const prefersReduced = useReducedMotion();

  return (
    <>
      <section
        id="policies"
        className="scroll-mt-20 border-b border-[var(--fy-line)] bg-[var(--fy-panel)]/55 py-16 sm:py-20"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl space-y-2">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--fy-a)]">
              <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>ChaloGhoomne Visa Compliance &amp; Operations</span>
            </div>
            <RiseTitle
              as="h2"
              className="text-3xl font-extrabold tracking-tight text-[var(--fy-ink)] sm:text-4xl"
            >
              Transparent Visa &amp; Travel Policies
            </RiseTitle>
            <p className="text-sm text-[var(--fy-muted)] sm:text-base">
              Clear immigration timelines, document checks, and 48-hour
              pre-departure protections enforced across every client and B2B
              partner file.
            </p>
          </div>

          <div className="mt-9 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {CHALO_VISA_POLICIES.map((policy, index) => {
              const Icon =
                POLICY_ICONS[policy.id as keyof typeof POLICY_ICONS] ??
                ShieldCheck;

              return (
                <motion.div
                  key={policy.id}
                  initial={prefersReduced ? false : { opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{
                    duration: 0.32,
                    delay: prefersReduced ? 0 : Math.min(index * 0.04, 0.2),
                  }}
                >
                  <Card padding="md" className="flex h-full flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--fy-100)] text-[var(--fy-a)]">
                          <Icon className="h-4 w-4" strokeWidth={1.75} />
                        </span>
                        <StatusPill tone="neutral">{policy.badge}</StatusPill>
                      </div>
                      <h3 className="mt-3.5 text-[15px] font-bold tracking-tight text-[var(--fy-ink)]">
                        {policy.title}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-[var(--fy-muted)]">
                        {policy.description}
                      </p>
                    </div>
                    <div className="mt-4 border-t border-[var(--fy-line)] pt-2.5 text-[11px] font-semibold text-[var(--fy-a)]">
                      {policy.highlight}
                    </div>
                  </Card>
                </motion.div>
              );
            })}
          </div>

          {/* New Delhi Shahpur Jat Desk Strip */}
          <Card variant="hero" padding="lg" className="mt-8 text-white">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
              <div className="space-y-2 lg:col-span-6">
                <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em]">
                  <Building2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>New Delhi Operations Headquarters</span>
                </div>
                <h3 className="text-xl font-extrabold tracking-tight sm:text-2xl">
                  ChaloGhoomne B2B &amp; Direct Visa Desk
                </h3>
                <p className="text-xs leading-relaxed text-white/80 sm:text-sm">
                  Visit our Shahpur Jat operations office or reach our visa
                  coordinators directly for priority UAE E-Visas, Schengen
                  biometric packs, and group departures.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:col-span-6">
                <div className="rounded-2xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-sm">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/75">
                    <MapPin className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>Office</span>
                  </div>
                  <p className="mt-1.5 text-xs font-semibold leading-snug text-white">
                    {CHALO_OFFICE.address}
                  </p>
                </div>

                <a
                  href={`mailto:${CHALO_OFFICE.email}`}
                  className="rounded-2xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-sm transition-colors hover:bg-white/15"
                >
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/75">
                    <Mail className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>B2B &amp; Visa Email</span>
                  </div>
                  <p className="mt-1.5 break-all text-xs font-semibold text-white">
                    {CHALO_OFFICE.email}
                  </p>
                </a>

                <a
                  href={CHALO_OFFICE.phoneHref}
                  className="rounded-2xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-sm transition-colors hover:bg-white/15"
                >
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/75">
                    <Phone className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>Concierge Hotline</span>
                  </div>
                  <p className="mt-1.5 text-xs font-semibold text-white fy-nums">
                    {CHALO_OFFICE.phoneDisplay}
                  </p>
                </a>
              </div>
            </div>
          </Card>
        </div>
      </section>

      <footer className="bg-[var(--fy-card)] py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <ChaloLogo size={28} variant="badge" />
            <div>
              <p className="text-sm font-bold text-[var(--fy-ink)]">
                ChaloGhoomne
              </p>
              <p className="text-[11px] text-[var(--fy-muted)]">
                Shahpur Jat, New Delhi · Curated Holidays &amp; Real-Time Visa Desk
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-[var(--fy-muted)]">
            <a href="#visa-desk" className="hover:text-[var(--fy-ink)]">
              Visa Desk
            </a>
            <a href="#packages" className="hover:text-[var(--fy-ink)]">
              Packages
            </a>
            <a href="#enquire" className="hover:text-[var(--fy-ink)]">
              Enquire
            </a>
            <Link href="/login" className="hover:text-[var(--fy-ink)]">
              Admin Login
            </Link>
            <Link href="/setup" className="hover:text-[var(--fy-ink)]">
              Admin Setup
            </Link>
          </div>
        </div>
      </footer>
    </>
  );
}

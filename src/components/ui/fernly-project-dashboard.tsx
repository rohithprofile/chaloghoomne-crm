"use client";

import {
  CalendarClock,
  CheckCircle2,
  Moon,
  PlaneTakeoff,
  ShieldAlert,
  Sparkles,
  Sun,
} from "lucide-react";
import { useState, type CSSProperties } from "react";
import { cn, formatInr } from "@/lib/utils";
import { BarsCard, Gauge, type BarDatum } from "./fernly-charts";
import {
  Card,
  CardTitle,
  ChaloLogo,
  Chip,
  CountUp,
  Highlight,
  Magnetic,
  ModalDialog,
  Seg,
  Stack,
  StatusPill,
  Switch,
  ViewHead,
} from "./fernly-primitives";
import { VisaDocumentFolder, type VisaFolderDocument } from "./icon-folder";

export type FernlyAccentKey = "emerald" | "ocean" | "teal" | "ember";

export const FERNLY_ACCENTS: Record<
  FernlyAccentKey,
  { label: string; hex: string }
> = {
  emerald: { label: "Forest Emerald", hex: "#1d7347" },
  ocean: { label: "Ocean Cobalt", hex: "#1f4fa8" },
  teal: { label: "Lagoon Teal", hex: "#0f766e" },
  ember: { label: "Atelier Ember", hex: "#b1491d" },
};

const PIPELINE_BARS: Record<"leads" | "revenue", BarDatum[]> = {
  leads: [
    { label: "New", full: "New Enquiry", value: 18, kind: "light" },
    { label: "Contact", full: "Contacted", value: 14, kind: "mid" },
    { label: "Quoted", full: "Quoted", value: 11, kind: "mid" },
    { label: "Nego", full: "Negotiating", value: 7, kind: "plan" },
    { label: "Booked", full: "Booked", value: 16, kind: "dark" },
    { label: "Visa", full: "Visa Filed", value: 9, kind: "plan" },
  ],
  revenue: [
    { label: "Dubai", full: "Dubai Escape", value: 420000, kind: "dark" },
    { label: "Europe", full: "Europe Rail", value: 370000, kind: "mid" },
    { label: "Bali", full: "Bali Villas", value: 250000, kind: "mid" },
    { label: "Kerala", full: "Kerala Backwaters", value: 196000, kind: "light" },
    { label: "Kashmir", full: "Kashmir Saffron", value: 165000, kind: "plan" },
    { label: "Ladakh", full: "Leh Ladakh", value: 144000, kind: "plan" },
  ],
};

const INITIAL_SHOWCASE_DOCS: VisaFolderDocument[] = [
  {
    key: "passport",
    label: "Passport Front & Back",
    status: "VERIFIED",
    remark: "6+ months validity confirmed",
  },
  {
    key: "photo",
    label: "White-BG Photo 35x45mm",
    status: "VERIFIED",
  },
  {
    key: "flight_ticket",
    label: "Confirmed Flight & Hotel",
    status: "RECEIVED",
    remark: "PNR verified; hotel voucher attached",
  },
  {
    key: "financials",
    label: "Bank Statement / ITR",
    status: "MISSING",
    remark: "Requested 3-month stamped PDF",
  },
  {
    key: "noc_employment",
    label: "NOC / Employment Proof",
    status: "RECEIVED",
  },
];

const NEXT_STATUS_CYCLE: Record<
  VisaFolderDocument["status"],
  VisaFolderDocument["status"]
> = {
  MISSING: "RECEIVED",
  RECEIVED: "VERIFIED",
  VERIFIED: "MISSING",
};

export interface FernlyDashboardProps {
  accent?: FernlyAccentKey;
  onAccentChange?: (accent: FernlyAccentKey) => void;
  dark?: boolean;
  onDarkChange?: (dark: boolean) => void;
  className?: string;
}

export function FernlyDashboard({
  accent: controlledAccent,
  onAccentChange,
  dark: controlledDark,
  onDarkChange,
  className,
}: FernlyDashboardProps) {
  const [internalAccent, setInternalAccent] =
    useState<FernlyAccentKey>("emerald");
  const [internalDark, setInternalDark] = useState<boolean>(false);
  const [metricView, setMetricView] = useState<"leads" | "revenue">("leads");
  const [docs, setDocs] = useState<VisaFolderDocument[]>(INITIAL_SHOWCASE_DOCS);
  const [dialogOpen, setDialogOpen] = useState<boolean>(false);

  const activeAccent = controlledAccent ?? internalAccent;
  const isDark = controlledDark ?? internalDark;

  const setAccent = (next: FernlyAccentKey) => {
    setInternalAccent(next);
    onAccentChange?.(next);
  };

  const setDark = (next: boolean) => {
    setInternalDark(next);
    onDarkChange?.(next);
  };

  const handleToggleDoc = (key: string) => {
    setDocs((prev) =>
      prev.map((doc) =>
        doc.key === key
          ? { ...doc, status: NEXT_STATUS_CYCLE[doc.status] }
          : doc,
      ),
    );
  };

  const verifiedCount = docs.filter((d) => d.status === "VERIFIED").length;
  const receivedCount = docs.filter((d) => d.status === "RECEIVED").length;
  const missingCount = docs.filter((d) => d.status === "MISSING").length;

  const rootStyle = {
    "--fy-a": FERNLY_ACCENTS[activeAccent].hex,
  } as CSSProperties;

  return (
    <section
      style={rootStyle}
      className={cn(
        "fy-root rounded-[28px] border border-[var(--fy-line)] bg-[var(--fy-canvas)] p-4 text-[var(--fy-ink)] sm:p-6",
        isDark && "fy-dark",
        className,
      )}
    >
      <div className="space-y-6">
        <ViewHead
          eyebrow="Warm Travel Atelier · Fernly Design System"
          title={
            <span className="inline-flex items-center gap-2.5">
              <ChaloLogo variant="badge" size={32} />
              <span>ChaloGhoomne Concierge Workspace</span>
            </span>
          }
          subtitle="Editorial density, tabular financial precision, live 4-accent theming, and interactive visa folder workflows."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1 rounded-full border border-[var(--fy-line)] bg-[var(--fy-card)] p-1">
                {(Object.keys(FERNLY_ACCENTS) as FernlyAccentKey[]).map(
                  (key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setAccent(key)}
                      title={FERNLY_ACCENTS[key].label}
                      aria-label={`Switch theme accent to ${FERNLY_ACCENTS[key].label}`}
                      className={cn(
                        "inline-flex h-6 w-6 items-center justify-center rounded-full transition-transform cursor-pointer",
                        activeAccent === key &&
                          "ring-2 ring-[var(--fy-ink)] ring-offset-2 ring-offset-[var(--fy-card)] scale-105",
                      )}
                      style={{ backgroundColor: FERNLY_ACCENTS[key].hex }}
                    />
                  ),
                )}
              </div>

              <button
                type="button"
                onClick={() => setDark(!isDark)}
                className="fy-ghost px-3 py-1.5 text-xs"
              >
                {isDark ? (
                  <Sun className="h-3.5 w-3.5" strokeWidth={1.75} />
                ) : (
                  <Moon className="h-3.5 w-3.5" strokeWidth={1.75} />
                )}
                <span>{isDark ? "Light Atelier" : "Dark Atelier"}</span>
              </button>

              <Magnetic>
                <button
                  type="button"
                  onClick={() => setDialogOpen(true)}
                  className="fy-primary px-4 py-2 text-xs"
                >
                  <Sparkles className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Inspect Design Spec</span>
                </button>
              </Magnetic>
            </div>
          }
        />

        <div className="fy-grid">
          <Card variant="hero" className="md:col-span-6 xl:col-span-5">
            <div className="flex h-full flex-col justify-between gap-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/14 px-2.5 py-1 text-[11px] font-semibold text-white/95">
                    <PlaneTakeoff className="h-3.5 w-3.5" strokeWidth={1.75} />
                    Dubai Express Desk · 3–4d SLA
                  </span>
                  <h3 className="mt-3 text-xl font-bold tracking-tight text-white sm:text-2xl">
                    Live Bookings &amp; Visa Clearance
                  </h3>
                </div>
                <Stack
                  items={[
                    { name: "Aarif Saifi" },
                    { name: "Rohan Verma" },
                    { name: "Priya Nair" },
                    { name: "Kabir Mehta" },
                  ]}
                  max={3}
                  size="sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 border-t border-white/15 pt-4">
                <div>
                  <div className="text-[11px] font-medium uppercase tracking-wider text-white/70">
                    Collected INR
                  </div>
                  <div className="mt-1 text-2xl font-extrabold tracking-tight text-white">
                    <CountUp value={304998} format={formatInr} />
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-medium uppercase tracking-wider text-white/70">
                    Pending Balance
                  </div>
                  <div className="mt-1 text-2xl font-extrabold tracking-tight text-white/90">
                    <CountUp value={273000} format={formatInr} />
                  </div>
                </div>
              </div>
            </div>
          </Card>

          <BarsCard
            className="md:col-span-6 xl:col-span-4"
            title={
              metricView === "leads"
                ? "Lead Funnel Velocity"
                : "Package Revenue Mix"
            }
            subtitle="Interactive hover & click bars with planned hatch"
            data={PIPELINE_BARS[metricView]}
            valueFormatter={
              metricView === "revenue"
                ? formatInr
                : (v) => `${v} active`
            }
            action={
              <Seg
                size="sm"
                value={metricView}
                onChange={setMetricView}
                options={[
                  { value: "leads", label: "Funnel" },
                  { value: "revenue", label: "INR" },
                ]}
              />
            }
          />

          <Gauge
            className="md:col-span-6 xl:col-span-3"
            title="Visa File Readiness"
            subtitle="Document verification split"
            total={docs.length}
            completed={verifiedCount}
            inProgress={receivedCount}
            pending={missingCount}
            centerLabel="Docs Verified"
            completedLabel="Verified"
            inProgressLabel="Received"
            pendingLabel="Missing"
          />

          <Card className="md:col-span-6 xl:col-span-5">
            <CardTitle
              title="Interactive Visa Document Folder"
              subtitle="Hover to fan documents; click folder or cards to cycle status"
              action={
                <StatusPill tone="warn" dot>
                  {"<48h SLA Watch"}
                </StatusPill>
              }
            />
            <div className="mt-3">
              <VisaDocumentFolder
                title="Dubai 30-Day Tourist E-Visa"
                subtitle="Applicant: Aarav Sharma · Ref CG-VS-2026-002"
                documents={docs}
                interactive
                onToggleDoc={handleToggleDoc}
              />
            </div>
          </Card>

          <Card className="md:col-span-6 xl:col-span-7">
            <CardTitle
              title="Advisory Queue & Status Semantics"
              subtitle="Hairline agenda stripes & muted inset-border status pills"
              action={
                <Chip active icon={<CheckCircle2 className="h-3 w-3" strokeWidth={1.75} />}>
                  SSE Live
                </Chip>
              }
            />
            <div className="fy-agenda mt-4">
              <div className="fy-evt" data-tone="danger">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[var(--fy-ink)]">
                      Critical &lt;48h Passport Rescan Alert
                    </span>
                    <StatusPill tone="danger" dot>
                      BLACKLIST_HOLD / URGENT
                    </StatusPill>
                  </div>
                  <p className="mt-1 text-xs text-[var(--fy-muted)]">
                    Collect crisp 300 DPI MRZ page before{" "}
                    <Highlight tone="warn">48h departure cutoff</Highlight> and
                    verify advance fee clearance.
                  </p>
                </div>
                <ShieldAlert
                  className="h-4 w-4 shrink-0 text-rose-500"
                  strokeWidth={1.75}
                />
              </div>

              <div className="fy-evt" data-tone="success">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[var(--fy-ink)]">
                      Dubai OTB Clearance Confirmed
                    </span>
                    <StatusPill tone="success" dot>
                      OTB CLEARED
                    </StatusPill>
                  </div>
                  <p className="mt-1 text-xs text-[var(--fy-muted)]">
                    Emirates PNR updated with approved 30-Day E-Visa and voucher
                    ready for WhatsApp dispatch.
                  </p>
                </div>
                <CalendarClock
                  className="h-4 w-4 shrink-0 text-[var(--fy-a)]"
                  strokeWidth={1.75}
                />
              </div>
            </div>
          </Card>
        </div>
      </div>

      <ModalDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title="Fernly Design Token Inspector"
        subtitle="Switch theme mode or accent color live across all tokens"
        footer={
          <button
            type="button"
            onClick={() => setDialogOpen(false)}
            className="fy-primary px-4 py-2 text-xs"
          >
            Done
          </button>
        }
      >
        <div className="space-y-4 text-sm text-[var(--fy-muted)]">
          <p>
            Active accent:{" "}
            <Highlight>{FERNLY_ACCENTS[activeAccent].label}</Highlight> (
            <code className="font-mono text-xs text-[var(--fy-ink)]">
              {FERNLY_ACCENTS[activeAccent].hex}
            </code>
            )
          </p>
          <Switch
            checked={isDark}
            onCheckedChange={setDark}
            label="Dark Atelier Mode"
            description="Toggles .fy-dark surface hierarchy while keeping dynamic --fy-a scale crisp."
          />
        </div>
      </ModalDialog>
    </section>
  );
}

export const FernlyDesignSystemShowcase = FernlyDashboard;

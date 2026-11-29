"use client";

import {
  Activity,
  ArrowUpRight,
  BellRing,
  CalendarClock,
  FileCheck2,
  Pause,
  PlaneTakeoff,
  Play,
  Plus,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Timer,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useCrmRealtime } from "@/components/crm/CrmShell";
import { LeadFormModal, QuickVisaModal } from "@/components/crm/LeadModals";
import {
  FOLLOWUP_CHANNEL_LABELS,
  VISA_STATUS_META,
  apiFetch,
  formatDateTime,
  formatRelativeTime,
  getEntityRoute,
  type DashboardStatsExtended,
} from "@/components/crm/crm-format";
import { BarsCard, Gauge } from "@/components/ui/fernly-charts";
import {
  Card,
  CardTitle,
  Chip,
  CountUp,
  Digit,
  Magnetic,
  StatusPill,
  ViewHead,
} from "@/components/ui/fernly-primitives";
import { cn, formatInr } from "@/lib/utils";

const FOCUS_PRESETS = [
  { label: "15m Triage", seconds: 15 * 60 },
  { label: "25m SLA Sprint", seconds: 25 * 60 },
  { label: "45m Visa Desk", seconds: 45 * 60 },
];

export default function CommandDashboardPage() {
  const { lastEvent, recentEvents, status: syncStatus, refreshBadges } =
    useCrmRealtime();

  const [stats, setStats] = useState<DashboardStatsExtended | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const [leadModalOpen, setLeadModalOpen] = useState(false);
  const [visaModalOpen, setVisaModalOpen] = useState(false);

  // Interactive SLA Focus Timer
  const [presetSeconds, setPresetSeconds] = useState(25 * 60);
  const [remainingSeconds, setRemainingSeconds] = useState(25 * 60);
  const [timerRunning, setTimerRunning] = useState(false);

  const fetchStats = useCallback(async () => {
    try {
      const payload = await apiFetch<DashboardStatsExtended>(
        "/api/dashboard/stats",
      );
      setStats(payload);
      setNowMs(Date.now());
      setErrorMsg(null);
    } catch {
      setErrorMsg("Unable to load dashboard metrics right now.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchStats();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchStats]);

  useEffect(() => {
    if (!lastEvent) return;
    const timer = window.setTimeout(() => {
      void fetchStats();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [lastEvent, fetchStats]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const mins = String(Math.floor(remainingSeconds / 60)).padStart(2, "0");
  const secs = String(remainingSeconds % 60).padStart(2, "0");

  const streamEvents =
    recentEvents.length > 0 ? recentEvents : (stats?.recentEvents ?? []);

  const totalLeads = stats?.leads.total ?? 0;
  const bookedLeads = stats?.leads.booked ?? 0;
  const activeLeads = stats?.leads.active ?? 0;
  const newEnquiries = stats?.leads.byStatus.NEW_ENQUIRY ?? 0;
  const pendingFollowUps = stats?.followUps.pendingTotal ?? 0;
  const overdueFollowUps = stats?.followUps.overdue ?? 0;
  const totalVisas = stats?.visas.total ?? 0;
  const visaAlertCount =
    (stats?.visas.correction48hAlerts ?? 0) +
    (stats?.visas.blacklistHolds ?? 0) +
    (stats?.visas.slaBreached ?? 0);
  const confirmedBookings = stats?.revenue.confirmedOrActiveBookings ?? 0;
  const totalRevenueInr = stats?.revenue.totalRevenueInr ?? 0;
  const collectedInr = stats?.revenue.collectedInr ?? 0;

  const gaugeCompleted = bookedLeads + (stats?.visas.approved ?? 0);
  const gaugeInProgress = activeLeads + (stats?.visas.inProgress ?? 0);
  const gaugePending = pendingFollowUps + (stats?.visas.pendingDocs ?? 0);
  const gaugeTotal = Math.max(1, gaugeCompleted + gaugeInProgress + gaugePending);

  return (
    <div className="space-y-6">
      <ViewHead
        eyebrow="ChaloGhoomne Real-Time Operations"
        title="Command Dashboard"
        subtitle="Live lead intake, Dubai 3–4 day visa SLA compliance, urgent 48h correction alerts, and INR booking velocity."
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <Magnetic>
              <button
                type="button"
                onClick={() => setVisaModalOpen(true)}
                className="fy-ghost px-4 py-2 text-xs font-semibold"
              >
                <FileCheck2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>New Visa File</span>
              </button>
            </Magnetic>
            <Magnetic>
              <button
                type="button"
                onClick={() => setLeadModalOpen(true)}
                className="fy-primary px-4 py-2 text-xs"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>New Lead</span>
              </button>
            </Magnetic>
          </div>
        }
      />

      {errorMsg && (
        <div className="rounded-2xl border border-[var(--fy-danger-bd)] bg-[var(--fy-danger-bg)] px-4 py-3 text-xs text-[var(--fy-danger-fg)]">
          {errorMsg}
        </div>
      )}

      {/* Top Row: 5 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {/* Hero Card: Total Leads + Conversion Rate */}
        <Link href="/dashboard/leads" className="group block">
          <Card
            variant="hero"
            className="flex h-full flex-col justify-between gap-4 transition-transform duration-200 group-hover:-translate-y-0.5"
          >
            <div className="relative z-10 flex items-start justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold text-white">
                <Users className="h-3.5 w-3.5" strokeWidth={1.75} />
                Total Leads
              </span>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white transition-transform duration-200 group-hover:rotate-45">
                <ArrowUpRight className="h-4 w-4" strokeWidth={1.75} />
              </span>
            </div>
            <div className="relative z-10">
              <div className="text-3xl font-extrabold tracking-tight text-white">
                <CountUp value={totalLeads} />
              </div>
              <div className="mt-1 flex items-center justify-between text-xs text-white/80 fy-nums">
                <span>
                  {stats?.leads.conversionRatePct ?? 0}% conversion
                </span>
                <span>{bookedLeads} booked</span>
              </div>
            </div>
          </Card>
        </Link>

        {/* New Enquiries */}
        <Link href="/dashboard/leads?status=NEW_ENQUIRY" className="group block">
          <Card
            variant="interactive"
            className="flex h-full flex-col justify-between gap-4"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--fy-muted)]">
                New Enquiries
              </span>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--fy-panel)] text-[var(--fy-ink)] transition-transform duration-200 group-hover:rotate-45">
                <ArrowUpRight className="h-4 w-4" strokeWidth={1.75} />
              </span>
            </div>
            <div>
              <div className="text-3xl font-extrabold tracking-tight text-[var(--fy-ink)]">
                <CountUp value={newEnquiries} />
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-[var(--fy-muted)]">
                <StatusPill tone="info" dot>
                  {activeLeads} active pipeline
                </StatusPill>
              </div>
            </div>
          </Card>
        </Link>

        {/* Pending Follow-ups */}
        <Link href="/dashboard/followups" className="group block">
          <Card
            variant="interactive"
            className="flex h-full flex-col justify-between gap-4"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--fy-muted)]">
                Pending Follow-ups
              </span>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--fy-panel)] text-[var(--fy-ink)] transition-transform duration-200 group-hover:rotate-45">
                <ArrowUpRight className="h-4 w-4" strokeWidth={1.75} />
              </span>
            </div>
            <div>
              <div className="text-3xl font-extrabold tracking-tight text-[var(--fy-ink)]">
                <CountUp value={pendingFollowUps} />
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                <StatusPill
                  tone={overdueFollowUps > 0 ? "danger" : "success"}
                  dot
                >
                  {overdueFollowUps} overdue
                </StatusPill>
              </div>
            </div>
          </Card>
        </Link>

        {/* Visa Applications */}
        <Link href="/dashboard/visas" className="group block">
          <Card
            variant="interactive"
            className="flex h-full flex-col justify-between gap-4"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--fy-muted)]">
                Visa Applications
              </span>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--fy-panel)] text-[var(--fy-ink)] transition-transform duration-200 group-hover:rotate-45">
                <ArrowUpRight className="h-4 w-4" strokeWidth={1.75} />
              </span>
            </div>
            <div>
              <div className="text-3xl font-extrabold tracking-tight text-[var(--fy-ink)]">
                <CountUp value={totalVisas} />
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                <StatusPill
                  tone={visaAlertCount > 0 ? "warn" : "success"}
                  dot
                >
                  {visaAlertCount} SLA / 48h alert{visaAlertCount === 1 ? "" : "s"}
                </StatusPill>
              </div>
            </div>
          </Card>
        </Link>

        {/* Confirmed Bookings + INR Revenue */}
        <Link href="/dashboard/bookings" className="group block sm:col-span-2 xl:col-span-1">
          <Card
            variant="interactive"
            className="flex h-full flex-col justify-between gap-4"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--fy-muted)]">
                Confirmed Bookings
              </span>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--fy-panel)] text-[var(--fy-ink)] transition-transform duration-200 group-hover:rotate-45">
                <ArrowUpRight className="h-4 w-4" strokeWidth={1.75} />
              </span>
            </div>
            <div>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-extrabold tracking-tight text-[var(--fy-ink)]">
                  <CountUp value={totalRevenueInr} format={formatInr} />
                </span>
              </div>
              <div className="mt-1.5 flex items-center justify-between text-[11px] text-[var(--fy-muted)] fy-nums">
                <StatusPill tone="success" dot>
                  {confirmedBookings} active
                </StatusPill>
                <span>Paid {formatInr(collectedInr)}</span>
              </div>
            </div>
          </Card>
        </Link>
      </div>

      {/* Middle Row: Weekly Activity Bars + Completion Gauge + Urgent 48h Watchlist */}
      <div className="fy-grid">
        <BarsCard
          className="md:col-span-6 xl:col-span-5"
          title="7-Day Enquiry & Visa Intake"
          subtitle="Daily CRM volume across landing enquiries & visa files"
          data={stats?.weeklyActivity ?? []}
          valueFormatter={(v) => `${v} files`}
          action={
            <Chip active={syncStatus === "live"} size="sm">
              {loading ? "Loading..." : "Last 7 Days"}
            </Chip>
          }
        />

        <Gauge
          className="md:col-span-6 xl:col-span-3"
          title="Pipeline & Visa Velocity"
          subtitle="Converted & approved vs active vs pending"
          total={gaugeTotal}
          completed={gaugeCompleted}
          inProgress={gaugeInProgress}
          pending={gaugePending}
          centerLabel="Booked / Approved"
          completedLabel="Cleared"
          inProgressLabel="Active"
          pendingLabel="Queued"
        />

        {/* Urgent Reminders & 48h Cutoff Watchlist Card */}
        <Card className="flex flex-col justify-between gap-4 md:col-span-6 xl:col-span-4">
          <CardTitle
            title="Urgent Reminders & 48h Watchlist"
            subtitle="Pre-travel cutoffs, blacklist holds & overdue tasks"
            icon={<ShieldAlert className="h-4 w-4" strokeWidth={1.75} />}
            action={
              <Link
                href="/dashboard/visas"
                className="text-xs font-semibold text-[var(--fy-a)] hover:underline"
              >
                Visa Desk
              </Link>
            }
          />

          <div className="fy-agenda flex-1">
            {(stats?.urgentVisas ?? []).slice(0, 3).map((visa) => (
              <Link
                key={visa.id}
                href="/dashboard/visas"
                className="fy-evt"
                data-tone={
                  visa.status === "BLACKLIST_HOLD" ||
                  visa.compliance?.isCorrectionLate ||
                  visa.compliance?.isWithin48hWindow
                    ? "danger"
                    : "warn"
                }
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-[11px] font-bold text-[var(--fy-ink)]">
                      {visa.applicationRef}
                    </span>
                    <StatusPill tone={VISA_STATUS_META[visa.status].tone}>
                      {VISA_STATUS_META[visa.status].shortLabel}
                    </StatusPill>
                    {visa.compliance?.isWithin48hWindow && (
                      <StatusPill tone="danger">&lt;48h Cutoff</StatusPill>
                    )}
                    {visa.otbRequired && !visa.otbCleared && (
                      <StatusPill tone="warn">OTB Due</StatusPill>
                    )}
                  </div>
                  <p className="mt-1 truncate text-xs font-medium text-[var(--fy-ink-2)]">
                    {visa.lead?.customerName ?? "Applicant"} · {visa.country}
                  </p>
                </div>
                <ArrowUpRight
                  className="mt-1 h-3.5 w-3.5 shrink-0 text-[var(--fy-soft)]"
                  strokeWidth={1.75}
                />
              </Link>
            ))}

            {(stats?.urgentFollowUps ?? []).slice(0, 2).map((fu) => (
              <Link
                key={fu.id}
                href="/dashboard/followups"
                className="fy-evt"
                data-tone={
                  new Date(fu.scheduledAt).getTime() < nowMs
                    ? "danger"
                    : "info"
                }
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-[var(--fy-ink)]">
                      {fu.lead?.customerName ?? "Follow-up"}
                    </span>
                    <span className="text-[10px] font-semibold text-[var(--fy-muted)]">
                      {FOLLOWUP_CHANNEL_LABELS[fu.channel]}
                    </span>
                  </div>
                  <p className="mt-0.5 line-clamp-1 text-[11px] text-[var(--fy-muted)]">
                    {fu.remarks}
                  </p>
                  <div className="mt-0.5 text-[10px] text-[var(--fy-soft)] fy-nums">
                    Due {formatDateTime(fu.scheduledAt)}
                  </div>
                </div>
                <CalendarClock
                  className="mt-1 h-3.5 w-3.5 shrink-0 text-[var(--fy-soft)]"
                  strokeWidth={1.75}
                />
              </Link>
            ))}

            {(stats?.urgentVisas?.length ?? 0) === 0 &&
              (stats?.urgentFollowUps?.length ?? 0) === 0 && (
                <div className="flex h-36 items-center justify-center rounded-2xl border border-dashed border-[var(--fy-line)] text-xs text-[var(--fy-muted)]">
                  No 48h cutoffs or overdue reminders right now.
                </div>
              )}
          </div>
        </Card>
      </div>

      {/* Bottom Row: Live Real-Time Activity Stream + Interactive SLA Focus Timer */}
      <div className="fy-grid">
        <Card className="md:col-span-6 xl:col-span-8">
          <CardTitle
            title="Live Real-Time Activity Stream"
            subtitle="Streams landing enquiries, stage transitions, visa updates & AI actions instantaneously"
            icon={<Activity className="h-4 w-4" strokeWidth={1.75} />}
            action={
              <StatusPill
                tone={syncStatus === "live" ? "success" : "warn"}
                dot
              >
                {syncStatus === "live" ? "SSE Connected" : "Syncing"}
              </StatusPill>
            }
          />

          <div className="mt-4 divide-y divide-[var(--fy-line)]">
            {streamEvents.length === 0 ? (
              <div className="py-10 text-center text-xs text-[var(--fy-muted)]">
                No recent events recorded yet.
              </div>
            ) : (
              streamEvents.slice(0, 7).map((evt) => (
                <Link
                  key={`${evt.id}-${evt.createdAt}`}
                  href={getEntityRoute(evt.entity, evt.entityId)}
                  className="flex items-start justify-between gap-3 py-3 transition-colors hover:bg-[var(--fy-panel)]/60 rounded-xl px-2 -mx-2"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--fy-panel)] text-[var(--fy-700)] dark:text-[#98e8be]">
                      {evt.entity === "AI" ? (
                        <Sparkles className="h-4 w-4" strokeWidth={1.75} />
                      ) : evt.entity === "VISA" ? (
                        <FileCheck2 className="h-4 w-4" strokeWidth={1.75} />
                      ) : evt.entity === "BOOKING" ? (
                        <PlaneTakeoff className="h-4 w-4" strokeWidth={1.75} />
                      ) : evt.entity === "FOLLOWUP" ? (
                        <BellRing className="h-4 w-4" strokeWidth={1.75} />
                      ) : (
                        <Users className="h-4 w-4" strokeWidth={1.75} />
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-[var(--fy-ink)]">
                          {evt.title}
                        </span>
                        <span className="rounded-full bg-[var(--fy-panel)] px-2 py-0.5 text-[10px] font-medium text-[var(--fy-muted)]">
                          {evt.entity}
                        </span>
                      </div>
                      {evt.detail && (
                        <p className="mt-0.5 truncate text-[11px] text-[var(--fy-muted)]">
                          {evt.detail}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="shrink-0 text-right text-[11px] text-[var(--fy-soft)]">
                    <div className="font-medium text-[var(--fy-muted)]">
                      {evt.actorName}
                    </div>
                    <div>{formatRelativeTime(evt.createdAt)}</div>
                  </div>
                </Link>
              ))
            )}
          </div>
        </Card>

        {/* Interactive SLA Focus Timer Card */}
        <Card
          variant="hero"
          className="flex flex-col justify-between gap-5 md:col-span-6 xl:col-span-4"
        >
          <div className="relative z-10 flex items-start justify-between gap-2">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">
                <Timer className="h-3 w-3" strokeWidth={1.75} />
                SLA Focus Timer
              </span>
              <h3 className="mt-2 text-lg font-bold tracking-tight text-white">
                Dubai Visa &amp; Lead Sprint
              </h3>
              <p className="mt-0.5 text-xs text-white/75">
                Stay ahead of the 48h correction cutoff and 3–4d filing window.
              </p>
            </div>
          </div>

          <div className="relative z-10 flex items-center justify-center rounded-2xl border border-white/15 bg-black/20 py-5 text-white">
            <div className="flex items-center gap-1 text-4xl font-extrabold tracking-tight">
              <Digit value={mins} size="xl" />
              <span className="pb-1 text-white/60">:</span>
              <Digit value={secs} size="xl" />
            </div>
          </div>

          <div className="relative z-10 space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {FOCUS_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setTimerRunning(false);
                    setPresetSeconds(preset.seconds);
                    setRemainingSeconds(preset.seconds);
                  }}
                  className={cn(
                    "rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer",
                    presetSeconds === preset.seconds
                      ? "bg-white text-[var(--fy-950)]"
                      : "bg-white/14 text-white/85 hover:bg-white/20",
                  )}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (remainingSeconds === 0) {
                    setRemainingSeconds(presetSeconds);
                  }
                  setTimerRunning((prev) => !prev);
                }}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-bold text-[var(--fy-950)] transition-transform active:scale-95 cursor-pointer"
              >
                {timerRunning ? (
                  <>
                    <Pause className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>Pause Sprint</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>Start Sprint</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTimerRunning(false);
                  setRemainingSeconds(presetSeconds);
                }}
                aria-label="Reset focus timer"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>
          </div>
        </Card>
      </div>

      {/* Quick Create Modals */}
      <LeadFormModal
        open={leadModalOpen}
        onClose={() => setLeadModalOpen(false)}
        onSaved={() => {
          void fetchStats();
          void refreshBadges();
        }}
      />
      <QuickVisaModal
        open={visaModalOpen}
        onClose={() => setVisaModalOpen(false)}
        onSaved={() => {
          void fetchStats();
          void refreshBadges();
        }}
      />
    </div>
  );
}

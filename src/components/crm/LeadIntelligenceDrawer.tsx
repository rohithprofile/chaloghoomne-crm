"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  AlertTriangle,
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  ExternalLink,
  FileCheck2,
  Loader2,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  PlaneTakeoff,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { StatusPill, type StatusTone } from "@/components/ui/fernly-primitives";
import { broadcastLocalSync } from "@/hooks/useRealtimeSync";
import { buildWhatsAppDeepLink, cn, formatInr } from "@/lib/utils";
import type {
  AiLeadSummary,
  FollowUpChannelType,
  LeadStatusType,
  LeadSummaryResponsePayload,
  WhatsAppIntent,
  WhatsAppReplyResponsePayload,
  WhatsAppTone,
} from "@/types/crm";
import { useCrmRealtime } from "./CrmShell";
import {
  LeadFormModal,
  QuickBookingModal,
  QuickVisaModal,
} from "./LeadModals";
import {
  ApiClientError,
  BOOKING_STATUS_META,
  FOLLOWUP_CHANNEL_LABELS,
  FOLLOWUP_STATUS_META,
  INQUIRY_TYPE_LABELS,
  LEAD_SOURCE_LABELS,
  LEAD_STATUS_META,
  LEAD_STATUS_ORDER,
  PAYMENT_STATUS_META,
  VISA_STATUS_META,
  apiFetch,
  formatDate,
  formatDateTime,
  toDatetimeLocalValue,
  unwrapEntity,
  type LeadDetailRecord,
  type LeadRecord,
  type TeamUserRecord,
  type TourPackageRecord,
} from "./crm-format";

const WHATSAPP_INTENTS: { value: WhatsAppIntent; label: string }[] = [
  { value: "quote", label: "Quote" },
  { value: "doc-request", label: "Doc Request" },
  { value: "48h-alert", label: "48h Alert" },
  { value: "blacklist-hold", label: "Blacklist Hold" },
  { value: "otb-clearance", label: "OTB Clearance" },
  { value: "visa-approved", label: "Visa Approved" },
  { value: "follow-up", label: "Follow-Up" },
  { value: "payment-reminder", label: "Payment Due" },
];

const WHATSAPP_TONES: { value: WhatsAppTone; label: string }[] = [
  { value: "warm", label: "Warm" },
  { value: "concise", label: "Concise" },
  { value: "urgent", label: "Urgent" },
  { value: "formal", label: "Formal" },
];

const TEMP_TONE_MAP: Record<AiLeadSummary["temperature"], StatusTone> = {
  HOT: "danger",
  WARM: "warn",
  COLD: "info",
};

export interface LeadIntelligenceDrawerProps {
  leadId: string | null;
  onClose: () => void;
  packages?: TourPackageRecord[];
  teamUsers?: TeamUserRecord[];
  onLeadChanged?: () => void;
}

export function LeadIntelligenceDrawer({
  leadId,
  onClose,
  packages,
  teamUsers,
  onLeadChanged,
}: LeadIntelligenceDrawerProps) {
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    if (!leadId) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [leadId, onClose]);

  return (
    <AnimatePresence>
      {leadId && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Lead intelligence workspace"
        >
          <motion.div
            initial={prefersReduced ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={prefersReduced ? undefined : { opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
          />

          <motion.div
            initial={prefersReduced ? false : { x: "100%" }}
            animate={{ x: 0 }}
            exit={prefersReduced ? undefined : { x: "100%" }}
            transition={{ type: "spring", stiffness: 360, damping: 34 }}
            className="relative z-10 flex h-[100dvh] w-full max-w-[700px] flex-col border-l border-[var(--fy-line-strong)] bg-[var(--fy-card)] shadow-[var(--fy-shadow-lg)]"
          >
            <DrawerBody
              key={leadId}
              leadId={leadId}
              onClose={onClose}
              packages={packages}
              teamUsers={teamUsers}
              onLeadChanged={onLeadChanged}
            />
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

function DrawerBody({
  leadId,
  onClose,
  packages,
  teamUsers,
  onLeadChanged,
}: {
  leadId: string;
  onClose: () => void;
  packages?: TourPackageRecord[];
  teamUsers?: TeamUserRecord[];
  onLeadChanged?: () => void;
}) {
  const { lastEvent } = useCrmRealtime();

  const [lead, setLead] = useState<LeadDetailRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Modals
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [visaModalOpen, setVisaModalOpen] = useState(false);
  const [bookingModalOpen, setBookingModalOpen] = useState(false);

  // AI Summary state
  const [summaryData, setSummaryData] =
    useState<LeadSummaryResponsePayload | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryError, setSummaryError] = useState<{
    notConfigured: boolean;
    message: string;
  } | null>(null);

  // AI WhatsApp Studio state
  const [waIntent, setWaIntent] = useState<WhatsAppIntent>("quote");
  const [waTone, setWaTone] = useState<WhatsAppTone>("warm");
  const [waInstruction, setWaInstruction] = useState("");
  const [waDraft, setWaDraft] = useState("");
  const [waMeta, setWaMeta] = useState<WhatsAppReplyResponsePayload | null>(
    null,
  );
  const [waLoading, setWaLoading] = useState(false);
  const [waError, setWaError] = useState<{
    notConfigured: boolean;
    message: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  // Quick follow-up form
  const [fuChannel, setFuChannel] = useState<FollowUpChannelType>("WHATSAPP");
  const [fuScheduledAt, setFuScheduledAt] = useState(() =>
    toDatetimeLocalValue(new Date(Date.now() + 2 * 3600_000)),
  );
  const [fuRemarks, setFuRemarks] = useState("");
  const [fuSaving, setFuSaving] = useState(false);
  const [fuError, setFuError] = useState<string | null>(null);

  const fetchLeadDetail = useCallback(async () => {
    try {
      const res = await apiFetch<unknown>(`/api/leads/${leadId}`);
      const detail = unwrapEntity<LeadDetailRecord>(res, ["lead"]);
      setLead(detail);
      setNowMs(Date.now());
      setLoadError(null);
      if (detail.aiSummaryJson) {
        setSummaryData((prev) =>
          prev && !prev.cached
            ? prev
            : {
                summary: detail.aiSummaryJson as AiLeadSummary,
                cached: true,
                updatedAt: detail.aiSummaryUpdatedAt ?? detail.updatedAt,
                modelUsed: "gemini-2.5-flash-cached",
              },
        );
      }
      setWaDraft((prev) => {
        if (prev.trim().length > 0) return prev;
        return `Namaste ${detail.customerName.split(" ")[0]}, thank you for reaching out to ChaloGhoomne regarding ${detail.destinationInterest}. Please share your preferred travel dates so our advisor can assist you.`;
      });
    } catch (err) {
      setLoadError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to load lead details.",
      );
    } finally {
      setLoading(false);
    }
  }, [leadId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchLeadDetail();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchLeadDetail]);

  useEffect(() => {
    if (!lastEvent) return;
    if (
      lastEvent.entityId === leadId ||
      lastEvent.entity === "FOLLOWUP" ||
      lastEvent.entity === "VISA" ||
      lastEvent.entity === "BOOKING" ||
      lastEvent.entity === "AI"
    ) {
      const timer = window.setTimeout(() => {
        void fetchLeadDetail();
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [lastEvent, leadId, fetchLeadDetail]);

  const handleStatusChange = async (nextStatus: LeadStatusType) => {
    if (!lead || lead.status === nextStatus) return;
    setUpdatingStatus(true);
    try {
      await apiFetch<unknown>(`/api/leads/${lead.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      broadcastLocalSync({
        entity: "LEAD",
        action: "UPDATED",
        entityId: lead.id,
        title: `${lead.customerName} moved to ${LEAD_STATUS_META[nextStatus].label}`,
        detail: lead.referenceCode,
      });
      await fetchLeadDetail();
      onLeadChanged?.();
    } catch {
      // Revert visual state automatically on refetch
      await fetchLeadDetail();
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleGenerateSummary = async (forceRefresh: boolean) => {
    if (!lead) return;
    setSummaryLoading(true);
    setSummaryError(null);
    try {
      const res = await apiFetch<LeadSummaryResponsePayload>(
        "/api/ai/lead-summary",
        {
          method: "POST",
          body: JSON.stringify({ leadId: lead.id, forceRefresh }),
        },
      );
      setSummaryData(res);
      broadcastLocalSync({
        entity: "AI",
        action: "AI_GENERATED",
        entityId: lead.id,
        title: `AI Summary ready for ${lead.customerName}`,
        detail: `${res.summary.temperature} · Score ${res.summary.intentScore}/100`,
      });
    } catch (err) {
      if (err instanceof ApiClientError) {
        setSummaryError({
          notConfigured:
            err.status === 503 || err.code === "AI_NOT_CONFIGURED",
          message: err.message,
        });
      } else {
        setSummaryError({
          notConfigured: false,
          message: "Failed to generate AI lead summary.",
        });
      }
    } finally {
      setSummaryLoading(false);
    }
  };

  const handleGenerateWhatsApp = async () => {
    if (!lead) return;
    setWaLoading(true);
    setWaError(null);
    try {
      const res = await apiFetch<WhatsAppReplyResponsePayload>(
        "/api/ai/whatsapp-reply",
        {
          method: "POST",
          body: JSON.stringify({
            leadId: lead.id,
            intent: waIntent,
            tone: waTone,
            customInstruction: waInstruction.trim() || undefined,
          }),
        },
      );
      setWaMeta(res);
      setWaDraft(res.replyText);
      broadcastLocalSync({
        entity: "AI",
        action: "AI_GENERATED",
        entityId: lead.id,
        title: `WhatsApp ${waIntent} draft generated`,
        detail: lead.customerName,
      });
    } catch (err) {
      if (err instanceof ApiClientError) {
        setWaError({
          notConfigured:
            err.status === 503 || err.code === "AI_NOT_CONFIGURED",
          message: err.message,
        });
      } else {
        setWaError({
          notConfigured: false,
          message: "Failed to generate WhatsApp reply.",
        });
      }
    } finally {
      setWaLoading(false);
    }
  };

  const handleCopyDraft = async () => {
    if (!waDraft.trim()) return;
    try {
      await navigator.clipboard.writeText(waDraft);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleAddFollowUp = async (event: FormEvent) => {
    event.preventDefault();
    if (!lead || !fuRemarks.trim()) return;
    setFuSaving(true);
    setFuError(null);
    try {
      await apiFetch<unknown>("/api/followups", {
        method: "POST",
        body: JSON.stringify({
          leadId: lead.id,
          channel: fuChannel,
          scheduledAt: new Date(fuScheduledAt).toISOString(),
          remarks: fuRemarks.trim(),
          status: "PENDING",
        }),
      });
      setFuRemarks("");
      broadcastLocalSync({
        entity: "FOLLOWUP",
        action: "CREATED",
        entityId: lead.id,
        title: `Follow-up scheduled for ${lead.customerName}`,
        detail: FOLLOWUP_CHANNEL_LABELS[fuChannel],
      });
      await fetchLeadDetail();
      onLeadChanged?.();
    } catch (err) {
      setFuError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to save follow-up.",
      );
    } finally {
      setFuSaving(false);
    }
  };

  const handleCompleteFollowUp = async (followUpId: string) => {
    try {
      await apiFetch<unknown>(`/api/followups/${followUpId}`, {
        method: "PATCH",
        body: JSON.stringify({
          status: "COMPLETED",
          outcome: "Completed from Lead Intelligence Drawer.",
        }),
      });
      broadcastLocalSync({
        entity: "FOLLOWUP",
        action: "UPDATED",
        entityId: leadId,
        title: "Follow-up marked complete",
        detail: lead?.customerName,
      });
      await fetchLeadDetail();
      onLeadChanged?.();
    } catch {
      // Ignore transient error
    }
  };

  const waHref = lead
    ? buildWhatsAppDeepLink(lead.whatsappNumber ?? lead.phone, waDraft)
    : "#";

  return (
    <>
      {/* Sticky Drawer Header */}
      <div className="flex items-start justify-between gap-3 border-b border-[var(--fy-line)] bg-[var(--fy-card)] px-5 py-4 sm:px-6">
        {loading ? (
          <div className="flex items-center gap-2 text-sm text-[var(--fy-muted)]">
            <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} />
            <span>Loading lead intelligence...</span>
          </div>
        ) : lead ? (
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[var(--fy-panel)] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[var(--fy-ink)] ring-1 ring-[var(--fy-line)]">
                {lead.referenceCode}
              </span>
              <StatusPill tone={LEAD_STATUS_META[lead.status].tone} dot>
                {LEAD_STATUS_META[lead.status].label}
              </StatusPill>
              <span className="rounded-full bg-[var(--fy-panel)] px-2 py-0.5 text-[11px] font-medium text-[var(--fy-muted)]">
                {LEAD_SOURCE_LABELS[lead.source]}
              </span>
              <span className="rounded-full bg-[var(--fy-panel)] px-2 py-0.5 text-[11px] font-medium text-[var(--fy-muted)]">
                {INQUIRY_TYPE_LABELS[lead.inquiryType]}
              </span>
            </div>
            <h2 className="mt-2 truncate text-xl font-bold tracking-tight text-[var(--fy-ink)]">
              {lead.customerName}
            </h2>
          </div>
        ) : (
          <div className="text-sm font-semibold text-[var(--fy-danger-fg)]">
            Lead unavailable
          </div>
        )}

        <div className="flex shrink-0 items-center gap-2">
          {lead && (
            <button
              type="button"
              onClick={() => setEditModalOpen(true)}
              className="fy-ghost px-3 py-1.5 text-xs"
            >
              <Edit3 className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Edit</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--fy-line)] bg-[var(--fy-panel)] text-[var(--fy-muted)] hover:text-[var(--fy-ink)] cursor-pointer"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="fy-scroll flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
        {loadError && (
          <div className="rounded-2xl border border-[var(--fy-danger-bd)] bg-[var(--fy-danger-bg)] p-4 text-xs text-[var(--fy-danger-fg)]">
            {loadError}
          </div>
        )}

        {lead && (
          <>
            {/* Contact, Destination & Quick Stage + Conversions */}
            <div className="rounded-[20px] border border-[var(--fy-line)] bg-[var(--fy-panel)] p-4">
              <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                <div className="flex items-center gap-2 text-[var(--fy-ink)]">
                  <Phone
                    className="h-3.5 w-3.5 shrink-0 text-[var(--fy-a)]"
                    strokeWidth={1.75}
                  />
                  <a
                    href={`tel:${lead.phone}`}
                    className="font-medium hover:underline fy-nums"
                  >
                    {lead.phone}
                  </a>
                  {lead.whatsappNumber &&
                    lead.whatsappNumber !== lead.phone && (
                      <span className="text-[var(--fy-muted)] fy-nums">
                        (WA: {lead.whatsappNumber})
                      </span>
                    )}
                </div>

                <div className="flex items-center gap-2 text-[var(--fy-ink)]">
                  <Mail
                    className="h-3.5 w-3.5 shrink-0 text-[var(--fy-a)]"
                    strokeWidth={1.75}
                  />
                  <span className="truncate">
                    {lead.email ?? "No email provided"}
                  </span>
                </div>

                <div className="flex items-center gap-2 text-[var(--fy-ink)]">
                  <MapPin
                    className="h-3.5 w-3.5 shrink-0 text-[var(--fy-a)]"
                    strokeWidth={1.75}
                  />
                  <span className="font-semibold">
                    {lead.destinationInterest}
                  </span>
                </div>

                <div className="flex items-center gap-2 text-[var(--fy-ink)]">
                  <Users
                    className="h-3.5 w-3.5 shrink-0 text-[var(--fy-a)]"
                    strokeWidth={1.75}
                  />
                  <span className="fy-nums">
                    {lead.travelersCount} traveler
                    {lead.travelersCount === 1 ? "" : "s"} ·{" "}
                    {formatDate(lead.travelDate)} ·{" "}
                    {lead.budgetInr !== null
                      ? formatInr(lead.budgetInr)
                      : "Budget open"}
                  </span>
                </div>
              </div>

              {lead.package && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--fy-line)] bg-[var(--fy-card)] px-3 py-2 text-xs">
                  <div>
                    <span className="font-semibold text-[var(--fy-ink)]">
                      {lead.package.title}
                    </span>
                    <span className="ml-2 text-[var(--fy-muted)]">
                      {lead.package.durationDays}D/
                      {lead.package.durationNights}N ·{" "}
                      <span className="font-semibold text-[var(--fy-ink)] fy-nums">
                        {formatInr(lead.package.basePriceInr)}
                      </span>
                    </span>
                  </div>
                  {lead.package.visaRequired && (
                    <StatusPill tone="info">
                      Visa SLA {lead.package.defaultVisaSlaDays}d
                    </StatusPill>
                  )}
                </div>
              )}

              {lead.notes && (
                <p className="mt-3 rounded-xl border border-[var(--fy-line)] bg-[var(--fy-card)] px-3 py-2 text-xs leading-relaxed text-[var(--fy-ink-2)]">
                  {lead.notes}
                </p>
              )}

              <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2.5 border-t border-[var(--fy-line)] pt-3">
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="drawer-lead-stage"
                    className="text-[11px] font-semibold text-[var(--fy-muted)]"
                  >
                    Stage:
                  </label>
                  <select
                    id="drawer-lead-stage"
                    disabled={updatingStatus}
                    value={lead.status}
                    onChange={(e) =>
                      void handleStatusChange(e.target.value as LeadStatusType)
                    }
                    className="rounded-full border border-[var(--fy-line-strong)] bg-[var(--fy-card)] px-3 py-1 text-xs font-semibold text-[var(--fy-ink)] focus:border-[var(--fy-a)] focus:outline-none"
                  >
                    {LEAD_STATUS_ORDER.map((st) => (
                      <option key={st} value={st}>
                        {LEAD_STATUS_META[st].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setVisaModalOpen(true)}
                    className="fy-ghost px-3 py-1.5 text-xs"
                  >
                    <FileCheck2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>Create Visa Application</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setBookingModalOpen(true)}
                    className="fy-primary px-3.5 py-1.5 text-xs"
                  >
                    <PlaneTakeoff className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>Convert to Booking</span>
                  </button>
                </div>
              </div>
            </div>

            {/* AI Customer Lead Summary Panel */}
            <section className="rounded-[20px] border border-[var(--fy-line)] bg-[var(--fy-card)] p-4 shadow-[var(--fy-shadow)]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--fy-100)] text-[var(--fy-700)] dark:text-[#98e8be]">
                    <Sparkles className="h-4 w-4" strokeWidth={1.75} />
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-[var(--fy-ink)]">
                      AI Customer Lead Summary
                    </h3>
                    <p className="text-[11px] text-[var(--fy-muted)]">
                      SHA-256 context-cached Gemini 2.5 Flash intelligence
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {summaryData && (
                    <StatusPill
                      tone={summaryData.cached ? "neutral" : "success"}
                    >
                      {summaryData.cached ? "Cached" : "Fresh"} ·{" "}
                      {summaryData.modelUsed}
                    </StatusPill>
                  )}
                  <button
                    type="button"
                    disabled={summaryLoading}
                    onClick={() =>
                      void handleGenerateSummary(Boolean(summaryData))
                    }
                    className="fy-ghost px-3 py-1.5 text-xs"
                  >
                    {summaryLoading ? (
                      <Loader2
                        className="h-3.5 w-3.5 animate-spin"
                        strokeWidth={1.75}
                      />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />
                    )}
                    <span>
                      {summaryData ? "Force Refresh" : "Generate Summary"}
                    </span>
                  </button>
                </div>
              </div>

              {summaryError && (
                <div
                  className={cn(
                    "mt-3 rounded-2xl border p-3.5 text-xs",
                    summaryError.notConfigured
                      ? "border-[var(--fy-warn-bd)] bg-[var(--fy-warn-bg)] text-[var(--fy-warn-fg)]"
                      : "border-[var(--fy-danger-bd)] bg-[var(--fy-danger-bg)] text-[var(--fy-danger-fg)]",
                  )}
                >
                  <div className="flex items-start gap-2">
                    <ShieldAlert
                      className="mt-0.5 h-4 w-4 shrink-0"
                      strokeWidth={1.75}
                    />
                    <div>
                      <div className="font-bold">
                        {summaryError.notConfigured
                          ? "Gemini AI Setup Required (HTTP 503 AI_NOT_CONFIGURED)"
                          : "Summary Generation Error"}
                      </div>
                      <p className="mt-0.5 leading-relaxed">
                        {summaryError.message}
                      </p>
                      {summaryError.notConfigured && (
                        <p className="mt-1 font-mono text-[11px]">
                          Set GEMINI_API_KEY=&quot;...&quot; in .env to enable
                          one-click AI intelligence. All CRM features remain
                          100% operational.
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {summaryData ? (
                <div className="mt-4 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[var(--fy-panel)] p-3">
                    <div className="flex items-center gap-2">
                      <StatusPill
                        tone={TEMP_TONE_MAP[summaryData.summary.temperature]}
                        dot
                      >
                        {summaryData.summary.temperature} INTENT
                      </StatusPill>
                      <span className="text-xs font-bold text-[var(--fy-ink)] fy-nums">
                        {summaryData.summary.intentScore}/100 Score
                      </span>
                    </div>
                    <div className="h-2 w-36 overflow-hidden rounded-full bg-[var(--fy-track)]">
                      <div
                        className="h-full rounded-full bg-[var(--fy-a)] transition-all duration-500"
                        style={{
                          width: `${Math.min(100, Math.max(0, summaryData.summary.intentScore))}%`,
                        }}
                      />
                    </div>
                  </div>

                  <p className="text-xs leading-relaxed text-[var(--fy-ink-2)]">
                    {summaryData.summary.travelerProfile}
                  </p>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-2xl border border-[var(--fy-line)] bg-[var(--fy-panel)] p-3">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--fy-muted)]">
                        Key Requirements
                      </div>
                      <ul className="mt-1.5 space-y-1 text-xs text-[var(--fy-ink)]">
                        {summaryData.summary.keyRequirements.map((item, i) => (
                          <li key={i} className="flex items-start gap-1.5">
                            <CheckCircle2
                              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--fy-a)]"
                              strokeWidth={1.75}
                            />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="rounded-2xl border border-[var(--fy-line)] bg-[var(--fy-panel)] p-3">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--fy-muted)]">
                        Risks &amp; Blockers
                      </div>
                      {summaryData.summary.risksOrBlockers.length === 0 ? (
                        <p className="mt-1.5 text-xs text-[var(--fy-muted)]">
                          No critical blockers flagged.
                        </p>
                      ) : (
                        <ul className="mt-1.5 space-y-1 text-xs text-[var(--fy-ink)]">
                          {summaryData.summary.risksOrBlockers.map((r, i) => (
                            <li key={i} className="flex items-start gap-1.5">
                              <AlertTriangle
                                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500"
                                strokeWidth={1.75}
                              />
                              <span>{r}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[var(--fy-line)] bg-[var(--fy-panel)] p-3 text-xs">
                    <span className="font-bold text-[var(--fy-ink)]">
                      Visa Readiness:{" "}
                    </span>
                    <span className="text-[var(--fy-ink-2)]">
                      {summaryData.summary.visaReadiness}
                    </span>
                  </div>

                  <div className="rounded-2xl bg-[var(--fy-100)] px-3.5 py-2.5 text-xs text-[var(--fy-900)] dark:text-[#e6f7ee]">
                    <span className="font-bold">Recommended Next Action: </span>
                    <span>{summaryData.summary.recommendedNextAction}</span>
                  </div>
                </div>
              ) : (
                !summaryError && (
                  <p className="mt-3 text-xs text-[var(--fy-muted)]">
                    Click &quot;Generate Summary&quot; to analyze itinerary fit,
                    visa readiness, 48h correction risk, and conversion score.
                  </p>
                )
              )}
            </section>

            {/* AI WhatsApp Reply Studio */}
            <section className="rounded-[20px] border border-[var(--fy-line)] bg-[var(--fy-card)] p-4 shadow-[var(--fy-shadow)]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--fy-100)] text-[var(--fy-700)] dark:text-[#98e8be]">
                    <MessageSquare className="h-4 w-4" strokeWidth={1.75} />
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-[var(--fy-ink)]">
                      AI WhatsApp Reply Studio
                    </h3>
                    <p className="text-[11px] text-[var(--fy-muted)]">
                      Grounded in live INR pricing, Dubai 3–4d SLA &amp; missing
                      docs
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={waLoading}
                  onClick={() => void handleGenerateWhatsApp()}
                  className="fy-primary px-3.5 py-1.5 text-xs"
                >
                  {waLoading ? (
                    <Loader2
                      className="h-3.5 w-3.5 animate-spin"
                      strokeWidth={1.75}
                    />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" strokeWidth={1.75} />
                  )}
                  <span>Generate Reply</span>
                </button>
              </div>

              <div className="mt-3.5 space-y-3">
                <div>
                  <div className="mb-1.5 text-[11px] font-semibold text-[var(--fy-muted)]">
                    Reply Intent
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {WHATSAPP_INTENTS.map((item) => (
                      <button
                        key={item.value}
                        type="button"
                        data-active={waIntent === item.value ? "true" : "false"}
                        onClick={() => setWaIntent(item.value)}
                        className="fy-chip cursor-pointer text-[11px]"
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="mr-1 text-[11px] font-semibold text-[var(--fy-muted)]">
                      Tone:
                    </span>
                    {WHATSAPP_TONES.map((t) => (
                      <button
                        key={t.value}
                        type="button"
                        data-active={waTone === t.value ? "true" : "false"}
                        onClick={() => setWaTone(t.value)}
                        className="fy-chip cursor-pointer text-[11px]"
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                <input
                  type="text"
                  value={waInstruction}
                  onChange={(e) => setWaInstruction(e.target.value)}
                  placeholder="Optional advisor instruction (e.g., highlight 50% advance option or morning slot)..."
                  className="w-full rounded-xl border border-[var(--fy-line)] bg-[var(--fy-panel)] px-3 py-2 text-xs text-[var(--fy-ink)] placeholder:text-[var(--fy-soft)] focus:border-[var(--fy-a)] focus:outline-none"
                />

                {waError && (
                  <div
                    className={cn(
                      "rounded-xl border p-3 text-xs",
                      waError.notConfigured
                        ? "border-[var(--fy-warn-bd)] bg-[var(--fy-warn-bg)] text-[var(--fy-warn-fg)]"
                        : "border-[var(--fy-danger-bd)] bg-[var(--fy-danger-bg)] text-[var(--fy-danger-fg)]",
                    )}
                  >
                    <div className="font-bold">
                      {waError.notConfigured
                        ? "Gemini AI Not Configured (503 AI_NOT_CONFIGURED)"
                        : "Drafting Failed"}
                    </div>
                    <p className="mt-0.5">{waError.message}</p>
                    <p className="mt-1 text-[11px] opacity-90">
                      You can still edit the message below and launch WhatsApp
                      directly.
                    </p>
                  </div>
                )}

                <textarea
                  rows={5}
                  value={waDraft}
                  onChange={(e) => setWaDraft(e.target.value)}
                  aria-label="WhatsApp message draft"
                  className="w-full rounded-2xl border border-[var(--fy-line)] bg-[var(--fy-panel)] p-3 text-xs leading-relaxed text-[var(--fy-ink)] focus:border-[var(--fy-a)] focus:bg-[var(--fy-card)] focus:outline-none"
                />

                {waMeta && (
                  <div className="space-y-2">
                    <div className="rounded-xl bg-[var(--fy-100)] px-3 py-2 text-[11px] text-[var(--fy-900)] dark:text-[#e6f7ee]">
                      <span className="font-bold">Next Step: </span>
                      <span>{waMeta.suggestedNextStep}</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {waMeta.groundingSources.map((src, i) => (
                        <span
                          key={i}
                          className="rounded-full border border-[var(--fy-line)] bg-[var(--fy-panel)] px-2 py-0.5 text-[10px] text-[var(--fy-muted)]"
                        >
                          {src}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyDraft()}
                    className="fy-ghost px-3.5 py-2 text-xs"
                  >
                    {copied ? (
                      <Check
                        className="h-3.5 w-3.5 text-emerald-500"
                        strokeWidth={1.75}
                      />
                    ) : (
                      <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                    )}
                    <span>{copied ? "Copied" : "Copy Draft"}</span>
                  </button>
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="fy-primary px-4 py-2 text-xs"
                  >
                    <span>Open in WhatsApp</span>
                    <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </a>
                </div>
              </div>
            </section>

            {/* Linked Visas & Bookings Snapshot */}
            {(lead.visas.length > 0 || lead.bookings.length > 0) && (
              <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {lead.visas.map((v) => (
                  <div
                    key={v.id}
                    className="rounded-2xl border border-[var(--fy-line)] bg-[var(--fy-panel)] p-3.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-[var(--fy-ink)]">
                        {v.applicationRef}
                      </span>
                      <StatusPill tone={VISA_STATUS_META[v.status].tone} dot>
                        {VISA_STATUS_META[v.status].shortLabel}
                      </StatusPill>
                    </div>
                    <div className="mt-1 font-semibold text-[var(--fy-ink)]">
                      {v.country}
                    </div>
                    <div className="mt-1 flex flex-wrap gap-1.5 text-[11px] text-[var(--fy-muted)]">
                      <span>SLA {v.processingSlaDays}d</span>
                      <span>·</span>
                      <span>
                        {v.feePaidInAdvance ? "Fee Paid" : "Fee Unpaid"}
                      </span>
                      {v.otbRequired && (
                        <>
                          <span>·</span>
                          <span>
                            {v.otbCleared ? "OTB Cleared" : "OTB Pending"}
                          </span>
                        </>
                      )}
                    </div>
                    {v.compliance?.isWithin48hWindow && (
                      <div className="mt-2 rounded-lg bg-[var(--fy-danger-bg)] px-2 py-1 text-[10px] font-semibold text-[var(--fy-danger-fg)]">
                        &lt;48h Pre-Travel Correction Window Active
                      </div>
                    )}
                  </div>
                ))}

                {lead.bookings.map((b) => (
                  <div
                    key={b.id}
                    className="rounded-2xl border border-[var(--fy-line)] bg-[var(--fy-panel)] p-3.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-[var(--fy-ink)]">
                        {b.bookingRef}
                      </span>
                      <StatusPill
                        tone={BOOKING_STATUS_META[b.bookingStatus].tone}
                        dot
                      >
                        {BOOKING_STATUS_META[b.bookingStatus].label}
                      </StatusPill>
                    </div>
                    <div className="mt-1 font-semibold text-[var(--fy-ink)]">
                      {formatInr(b.paidAmountInr)} /{" "}
                      {formatInr(b.totalAmountInr)}
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[11px] text-[var(--fy-muted)]">
                      <span>{formatDate(b.travelStartDate)}</span>
                      <StatusPill
                        tone={PAYMENT_STATUS_META[b.paymentStatus].tone}
                      >
                        {PAYMENT_STATUS_META[b.paymentStatus].label}
                      </StatusPill>
                    </div>
                  </div>
                ))}
              </section>
            )}

            {/* Follow-up Remarks Timeline & Quick Logger */}
            <section className="rounded-[20px] border border-[var(--fy-line)] bg-[var(--fy-card)] p-4 shadow-[var(--fy-shadow)]">
              <div className="flex items-center gap-2">
                <CalendarClock
                  className="h-4 w-4 text-[var(--fy-a)]"
                  strokeWidth={1.75}
                />
                <h3 className="text-sm font-bold text-[var(--fy-ink)]">
                  Follow-up Timeline &amp; Quick Logger
                </h3>
              </div>

              <form
                onSubmit={(e) => void handleAddFollowUp(e)}
                className="mt-3 space-y-2.5 rounded-2xl border border-[var(--fy-line)] bg-[var(--fy-panel)] p-3"
              >
                {fuError && (
                  <div className="text-xs text-[var(--fy-danger-fg)]">
                    {fuError}
                  </div>
                )}
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <select
                    value={fuChannel}
                    onChange={(e) =>
                      setFuChannel(e.target.value as FollowUpChannelType)
                    }
                    aria-label="Follow-up channel"
                    className="rounded-xl border border-[var(--fy-line)] bg-[var(--fy-card)] px-2.5 py-1.5 text-xs text-[var(--fy-ink)]"
                  >
                    {(
                      Object.keys(
                        FOLLOWUP_CHANNEL_LABELS,
                      ) as FollowUpChannelType[]
                    ).map((ch) => (
                      <option key={ch} value={ch}>
                        {FOLLOWUP_CHANNEL_LABELS[ch]}
                      </option>
                    ))}
                  </select>
                  <input
                    type="datetime-local"
                    required
                    value={fuScheduledAt}
                    onChange={(e) => setFuScheduledAt(e.target.value)}
                    aria-label="Scheduled follow-up time"
                    className="rounded-xl border border-[var(--fy-line)] bg-[var(--fy-card)] px-2.5 py-1.5 text-xs text-[var(--fy-ink)]"
                  />
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    value={fuRemarks}
                    onChange={(e) => setFuRemarks(e.target.value)}
                    placeholder="Add remark or next follow-up action..."
                    className="min-w-0 flex-1 rounded-xl border border-[var(--fy-line)] bg-[var(--fy-card)] px-3 py-1.5 text-xs text-[var(--fy-ink)] placeholder:text-[var(--fy-soft)]"
                  />
                  <button
                    type="submit"
                    disabled={fuSaving}
                    className="fy-primary shrink-0 px-3.5 py-1.5 text-xs"
                  >
                    {fuSaving ? (
                      <Loader2
                        className="h-3.5 w-3.5 animate-spin"
                        strokeWidth={1.75}
                      />
                    ) : (
                      <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
                    )}
                    <span>Log</span>
                  </button>
                </div>
              </form>

              <div className="fy-agenda mt-3.5">
                {lead.followUps.length === 0 ? (
                  <p className="py-2 text-xs text-[var(--fy-muted)]">
                    No follow-ups logged yet.
                  </p>
                ) : (
                  lead.followUps.map((fu) => (
                    <div
                      key={fu.id}
                      className="fy-evt"
                      data-tone={
                        fu.status === "COMPLETED"
                          ? "success"
                          : new Date(fu.scheduledAt).getTime() < nowMs
                            ? "danger"
                            : "warn"
                      }
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-[var(--fy-ink)]">
                            {FOLLOWUP_CHANNEL_LABELS[fu.channel]}
                          </span>
                          <StatusPill
                            tone={FOLLOWUP_STATUS_META[fu.status].tone}
                          >
                            {FOLLOWUP_STATUS_META[fu.status].label}
                          </StatusPill>
                          <span className="text-[11px] text-[var(--fy-muted)] fy-nums">
                            {formatDateTime(fu.scheduledAt)}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[var(--fy-ink-2)]">
                          {fu.remarks}
                        </p>
                        {fu.outcome && (
                          <p className="mt-1 text-[11px] text-[var(--fy-muted)]">
                            Outcome: {fu.outcome}
                          </p>
                        )}
                      </div>
                      {fu.status === "PENDING" && (
                        <button
                          type="button"
                          onClick={() => void handleCompleteFollowUp(fu.id)}
                          className="fy-ghost shrink-0 px-2.5 py-1 text-[11px]"
                        >
                          Done
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </section>
          </>
        )}
      </div>

      {/* Sub-Modals launched from Drawer */}
      {lead && (
        <>
          <LeadFormModal
            open={editModalOpen}
            onClose={() => setEditModalOpen(false)}
            initialLead={lead as LeadRecord}
            packages={packages}
            teamUsers={teamUsers}
            onSaved={() => {
              void fetchLeadDetail();
              onLeadChanged?.();
            }}
          />
          <QuickVisaModal
            open={visaModalOpen}
            onClose={() => setVisaModalOpen(false)}
            defaultLeadId={lead.id}
            defaultCountry={lead.destinationInterest}
            defaultTravelDate={lead.travelDate}
            teamUsers={teamUsers}
            onSaved={() => {
              void fetchLeadDetail();
              onLeadChanged?.();
            }}
          />
          <QuickBookingModal
            open={bookingModalOpen}
            onClose={() => setBookingModalOpen(false)}
            defaultLeadId={lead.id}
            defaultPackageId={lead.packageId ?? undefined}
            defaultTravelersCount={lead.travelersCount}
            defaultTravelStartDate={lead.travelDate}
            packages={packages}
            onSaved={() => {
              void fetchLeadDetail();
              onLeadChanged?.();
            }}
          />
        </>
      )}
    </>
  );
}

"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Clock4,
  ExternalLink,
  FileCheck2,
  Loader2,
  Plus,
  ShieldAlert,
  Stamp,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useCrmRealtime, useCrmShell } from "@/components/crm/CrmShell";
import { LeadIntelligenceDrawer } from "@/components/crm/LeadIntelligenceDrawer";
import { QuickVisaModal } from "@/components/crm/LeadModals";
import {
  VISA_STATUS_META,
  VISA_TYPE_LABELS,
  apiFetch,
  formatDate,
  formatDateTime,
  unwrapEntity,
  unwrapList,
  type TeamUserRecord,
  type VisaRecord,
} from "@/components/crm/crm-format";
import {
  Card,
  CardTitle,
  Chip,
  Magnetic,
  StatusPill,
  Switch,
  ViewHead,
} from "@/components/ui/fernly-primitives";
import { VisaDocumentFolder } from "@/components/ui/icon-folder";
import { broadcastLocalSync } from "@/hooks/useRealtimeSync";
import { cn, formatInr } from "@/lib/utils";
import type { VisaDocumentStatus, VisaStatusType } from "@/types/crm";

type VisaFilterKey =
  | "ALL"
  | "DOCUMENTS_PENDING"
  | "CORRECTION_48H"
  | "BLACKLIST_HOLD"
  | "OTB_PENDING"
  | "APPROVED";

const NEXT_DOC_STATUS: Record<VisaDocumentStatus, VisaDocumentStatus> = {
  MISSING: "RECEIVED",
  RECEIVED: "VERIFIED",
  VERIFIED: "MISSING",
};

const STAGE_STEPPER: { status: VisaStatusType; label: string }[] = [
  { status: "DOCUMENTS_PENDING", label: "Docs Pending" },
  { status: "UNDER_REVIEW", label: "Under Review" },
  { status: "SUBMITTED_TO_EMBASSY", label: "Embassy Filed" },
  { status: "APPROVED", label: "Approved" },
];

function computeSlaBadgeText(visa: VisaRecord): {
  label: string;
  tone: "success" | "warn" | "danger" | "info" | "neutral";
} {
  if (visa.status === "APPROVED") {
    return { label: `Approved · ${visa.processingSlaDays}d SLA`, tone: "success" };
  }
  if (visa.status === "REJECTED") {
    return { label: "Rejected", tone: "danger" };
  }
  if (visa.compliance?.isSlaBreached) {
    return { label: `SLA Breached (${visa.processingSlaDays}d)`, tone: "danger" };
  }
  if (visa.compliance?.slaDeadlineAt) {
    const diffHours = Math.round(
      (new Date(visa.compliance.slaDeadlineAt).getTime() - Date.now()) /
        3_600_000,
    );
    const daysLeft = Math.max(0, Math.ceil(diffHours / 24));
    return {
      label: `${daysLeft}d left · ${visa.processingSlaDays}d SLA`,
      tone: diffHours <= 24 ? "warn" : "info",
    };
  }
  const isDubai = /\b(dubai|uae|emirates)\b/i.test(visa.country);
  return {
    label: isDubai
      ? `Dubai 3–4d SLA (${visa.processingSlaDays}d)`
      : `${visa.processingSlaDays}d Working SLA`,
    tone: "neutral",
  };
}

export default function VisasPage() {
  const { searchQuery } = useCrmShell();
  const { lastEvent, refreshBadges } = useCrmRealtime();

  const [visas, setVisas] = useState<VisaRecord[]>([]);
  const [teamUsers, setTeamUsers] = useState<TeamUserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [filter, setFilter] = useState<VisaFilterKey>("ALL");
  const [selectedVisaId, setSelectedVisaId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [drawerLeadId, setDrawerLeadId] = useState<string | null>(null);

  const [savingId, setSavingId] = useState<string | null>(null);
  const [remarksDraft, setRemarksDraft] = useState<string>("");
  const [remarksVisaId, setRemarksVisaId] = useState<string | null>(null);

  const loadVisas = useCallback(async () => {
    try {
      const [visasRes, usersRes] = await Promise.all([
        apiFetch<unknown>("/api/visas"),
        apiFetch<unknown>("/api/admin/users"),
      ]);
      const list = unwrapList<VisaRecord>(visasRes, ["visas"]);
      setVisas(list);
      setTeamUsers(unwrapList<TeamUserRecord>(usersRes, ["users"]));
      setSelectedVisaId((prev) =>
        prev && list.some((v) => v.id === prev) ? prev : (list[0]?.id ?? null),
      );
      setErrorMsg(null);
    } catch {
      setErrorMsg("Unable to load ChaloGhoomne Visa Desk records.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadVisas();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadVisas]);

  useEffect(() => {
    if (!lastEvent) return;
    if (lastEvent.entity === "VISA" || lastEvent.entity === "LEAD") {
      const timer = window.setTimeout(() => {
        void loadVisas();
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [lastEvent, loadVisas]);

  const filterCounts = useMemo(() => {
    return {
      ALL: visas.length,
      DOCUMENTS_PENDING: visas.filter((v) => v.status === "DOCUMENTS_PENDING")
        .length,
      CORRECTION_48H: visas.filter(
        (v) =>
          v.status !== "APPROVED" &&
          v.status !== "REJECTED" &&
          Boolean(
            v.compliance?.isWithin48hWindow || v.compliance?.isCorrectionLate,
          ),
      ).length,
      BLACKLIST_HOLD: visas.filter((v) => v.status === "BLACKLIST_HOLD").length,
      OTB_PENDING: visas.filter(
        (v) => v.status !== "REJECTED" && v.otbRequired && !v.otbCleared,
      ).length,
      APPROVED: visas.filter((v) => v.status === "APPROVED").length,
    };
  }, [visas]);

  const filteredVisas = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visas.filter((visa) => {
      if (filter === "DOCUMENTS_PENDING" && visa.status !== "DOCUMENTS_PENDING")
        return false;
      if (
        filter === "CORRECTION_48H" &&
        (visa.status === "APPROVED" ||
          visa.status === "REJECTED" ||
          (!visa.compliance?.isWithin48hWindow &&
            !visa.compliance?.isCorrectionLate))
      ) {
        return false;
      }
      if (filter === "BLACKLIST_HOLD" && visa.status !== "BLACKLIST_HOLD")
        return false;
      if (
        filter === "OTB_PENDING" &&
        (visa.status === "REJECTED" || !visa.otbRequired || visa.otbCleared)
      ) {
        return false;
      }
      if (filter === "APPROVED" && visa.status !== "APPROVED") return false;

      if (!q) return true;
      return (
        visa.applicationRef.toLowerCase().includes(q) ||
        visa.country.toLowerCase().includes(q) ||
        (visa.lead?.customerName.toLowerCase().includes(q) ?? false) ||
        (visa.lead?.referenceCode.toLowerCase().includes(q) ?? false)
      );
    });
  }, [visas, filter, searchQuery]);

  const activeVisa = useMemo(() => {
    return (
      filteredVisas.find((v) => v.id === selectedVisaId) ??
      filteredVisas[0] ??
      null
    );
  }, [filteredVisas, selectedVisaId]);

  const activeRemarksValue =
    activeVisa && remarksVisaId === activeVisa.id
      ? remarksDraft
      : (activeVisa?.embassyRemarks ?? "");

  const patchVisa = async (
    visa: VisaRecord,
    patch: Record<string, unknown>,
    syncTitle: string,
  ) => {
    setSavingId(visa.id);
    try {
      const res = await apiFetch<unknown>(`/api/visas/${visa.id}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
      const updated = unwrapEntity<VisaRecord>(res, ["visa"]);
      setVisas((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      broadcastLocalSync({
        entity: "VISA",
        action: "UPDATED",
        entityId: updated.id,
        title: syncTitle,
        detail: `${updated.applicationRef} · ${updated.country}`,
      });
      void refreshBadges();
    } catch {
      void loadVisas();
    } finally {
      setSavingId(null);
    }
  };

  const handleToggleChecklistDoc = (visa: VisaRecord, docKey: string) => {
    const nextChecklist = visa.documentChecklist.map((doc) =>
      doc.key === docKey
        ? { ...doc, status: NEXT_DOC_STATUS[doc.status] }
        : doc,
    );

    // Optimistic update
    setVisas((prev) =>
      prev.map((item) =>
        item.id === visa.id
          ? { ...item, documentChecklist: nextChecklist }
          : item,
      ),
    );

    void patchVisa(
      visa,
      { documentChecklist: nextChecklist },
      `Checklist updated for ${visa.applicationRef}`,
    );
  };

  return (
    <div className="space-y-5">
      <ViewHead
        eyebrow="ChaloGhoomne Visa Operations Desk"
        title="Visa Compliance & Document Desk"
        subtitle="Dubai 3–4 working day SLA tracking, interactive document verification folders, OTB toggles, 48h correction cutoffs, and blacklist hold triage."
        actions={
          <Magnetic>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="fy-primary px-4 py-2 text-xs"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>New Visa Application</span>
            </button>
          </Magnetic>
        }
      />

      {/* Filter Chips */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { key: "ALL", label: "All Applications" },
            { key: "DOCUMENTS_PENDING", label: "Documents Pending" },
            { key: "CORRECTION_48H", label: "48h Correction Risk" },
            { key: "BLACKLIST_HOLD", label: "Blacklist Hold" },
            { key: "OTB_PENDING", label: "OTB Pending" },
            { key: "APPROVED", label: "Approved" },
          ] as { key: VisaFilterKey; label: string }[]
        ).map((item) => (
          <Chip
            key={item.key}
            active={filter === item.key}
            count={filterCounts[item.key]}
            onClick={() => setFilter(item.key)}
          >
            {item.label}
          </Chip>
        ))}
      </div>

      {errorMsg && (
        <div className="rounded-2xl border border-[var(--fy-danger-bd)] bg-[var(--fy-danger-bg)] px-4 py-3 text-xs text-[var(--fy-danger-fg)]">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-[var(--fy-line)] bg-[var(--fy-card)] py-16 text-center text-sm text-[var(--fy-muted)]">
          Loading Visa Desk...
        </div>
      ) : filteredVisas.length === 0 ? (
        <Card className="py-14 text-center">
          <Stamp
            className="mx-auto h-8 w-8 text-[var(--fy-soft)]"
            strokeWidth={1.75}
          />
          <h3 className="mt-2 text-sm font-bold text-[var(--fy-ink)]">
            No visa files match this filter
          </h3>
          <p className="mt-1 text-xs text-[var(--fy-muted)]">
            Select another filter pill or open a new visa application.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          {/* Left List of Visa Files */}
          <div className="space-y-3 xl:col-span-5">
            {filteredVisas.map((visa) => {
              const selected = activeVisa?.id === visa.id;
              const sla = computeSlaBadgeText(visa);
              const verified =
                visa.compliance?.verifiedDocs ??
                visa.documentChecklist.filter((d) => d.status === "VERIFIED")
                  .length;
              const totalDocs =
                visa.compliance?.totalDocs ?? visa.documentChecklist.length;
              const is48hAlert =
                visa.status !== "APPROVED" &&
                visa.status !== "REJECTED" &&
                Boolean(
                  visa.compliance?.isWithin48hWindow ||
                    visa.compliance?.isCorrectionLate,
                );

              return (
                <button
                  key={visa.id}
                  type="button"
                  onClick={() => {
                    setSelectedVisaId(visa.id);
                    setRemarksVisaId(visa.id);
                    setRemarksDraft(visa.embassyRemarks ?? "");
                  }}
                  className={cn(
                    "w-full rounded-[20px] border p-4 text-left transition-all cursor-pointer",
                    selected
                      ? "border-[var(--fy-a)] bg-[var(--fy-card)] ring-1 ring-[var(--fy-a)] shadow-[var(--fy-shadow)]"
                      : "border-[var(--fy-line)] bg-[var(--fy-card)] hover:border-[var(--fy-line-strong)]",
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[var(--fy-ink)]">
                      {visa.applicationRef}
                    </span>
                    <StatusPill tone={VISA_STATUS_META[visa.status].tone} dot>
                      {VISA_STATUS_META[visa.status].label}
                    </StatusPill>
                  </div>

                  <div className="mt-2 flex items-baseline justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-[var(--fy-ink)]">
                        {visa.lead?.customerName ?? "Applicant"}
                      </div>
                      <div className="truncate text-xs text-[var(--fy-muted)]">
                        {visa.country} · {VISA_TYPE_LABELS[visa.visaType]}
                      </div>
                    </div>
                    <span className="shrink-0 text-xs font-bold text-[var(--fy-ink)] fy-nums">
                      {formatInr(visa.feeAmountInr)}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    <StatusPill tone={sla.tone}>{sla.label}</StatusPill>
                    {is48hAlert && (
                      <StatusPill tone="danger" dot>
                        &lt;48h Alert
                      </StatusPill>
                    )}
                    <StatusPill
                      tone={visa.feePaidInAdvance ? "success" : "warn"}
                    >
                      {visa.feePaidInAdvance ? "Fee Paid" : "Advance Unpaid"}
                    </StatusPill>
                    {visa.otbRequired && (
                      <StatusPill tone={visa.otbCleared ? "success" : "warn"}>
                        {visa.otbCleared ? "OTB Cleared" : "OTB Pending"}
                      </StatusPill>
                    )}
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--fy-line)] pt-2.5 text-[11px] text-[var(--fy-muted)] fy-nums">
                    <span>
                      Checklist: {verified}/{totalDocs} verified
                    </span>
                    <span>Travel: {formatDate(visa.travelDate)}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Selected Visa Interactive Desk */}
          {activeVisa && (
            <div className="space-y-5 xl:col-span-7">
              <Card className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-[var(--fy-panel)] px-2.5 py-0.5 font-mono text-xs font-bold text-[var(--fy-ink)] ring-1 ring-[var(--fy-line)]">
                        {activeVisa.applicationRef}
                      </span>
                      <StatusPill
                        tone={computeSlaBadgeText(activeVisa).tone}
                        dot
                      >
                        {computeSlaBadgeText(activeVisa).label}
                      </StatusPill>
                      {savingId === activeVisa.id && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-[var(--fy-muted)]">
                          <Loader2
                            className="h-3 w-3 animate-spin"
                            strokeWidth={1.75}
                          />
                          Saving...
                        </span>
                      )}
                    </div>
                    <h2 className="mt-2 text-xl font-bold tracking-tight text-[var(--fy-ink)]">
                      {activeVisa.lead?.customerName ?? "Applicant"} ·{" "}
                      {activeVisa.country}
                    </h2>
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[var(--fy-muted)]">
                      <span>{VISA_TYPE_LABELS[activeVisa.visaType]}</span>
                      <span>·</span>
                      <span>
                        Travel Date: {formatDate(activeVisa.travelDate)}
                      </span>
                      {activeVisa.lead && (
                        <button
                          type="button"
                          onClick={() => setDrawerLeadId(activeVisa.lead!.id)}
                          className="inline-flex items-center gap-1 font-semibold text-[var(--fy-a)] hover:underline cursor-pointer"
                        >
                          <span>
                            Open Lead ({activeVisa.lead.referenceCode})
                          </span>
                          <ExternalLink
                            className="h-3 w-3"
                            strokeWidth={1.75}
                          />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--fy-muted)]">
                      Visa Fee
                    </div>
                    <div className="text-xl font-extrabold text-[var(--fy-ink)] fy-nums">
                      {formatInr(activeVisa.feeAmountInr)}
                    </div>
                  </div>
                </div>

                {/* 48h Pre-Travel Correction Window Alert */}
                {(activeVisa.compliance?.isWithin48hWindow ||
                  activeVisa.compliance?.isCorrectionLate ||
                  activeVisa.compliance?.correctionDeadlineAt) && (
                  <div
                    className={cn(
                      "rounded-2xl border p-3.5 text-xs",
                      activeVisa.compliance?.isWithin48hWindow ||
                        activeVisa.compliance?.isCorrectionLate
                        ? "border-[var(--fy-danger-bd)] bg-[var(--fy-danger-bg)] text-[var(--fy-danger-fg)]"
                        : "border-[var(--fy-line)] bg-[var(--fy-panel)] text-[var(--fy-ink-2)]",
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-start gap-2">
                        <AlertTriangle
                          className="mt-0.5 h-4 w-4 shrink-0"
                          strokeWidth={1.75}
                        />
                        <div>
                          <div className="font-bold">
                            {activeVisa.compliance?.isCorrectionLate
                              ? "CRITICAL: 48h Pre-Travel Correction Cutoff Passed / Late"
                              : activeVisa.compliance?.isWithin48hWindow
                                ? "URGENT: Within 48h Pre-Travel Correction Window"
                                : "48h Pre-Travel Correction Cutoff"}
                          </div>
                          <div className="mt-0.5 opacity-90 fy-nums">
                            Cutoff:{" "}
                            {formatDateTime(
                              activeVisa.compliance?.correctionDeadlineAt,
                            )}
                            {activeVisa.correctionInformedAt
                              ? ` · Traveler informed ${formatDateTime(activeVisa.correctionInformedAt)}`
                              : " · Traveler not yet marked informed"}
                          </div>
                        </div>
                      </div>

                      {!activeVisa.correctionInformedAt && (
                        <button
                          type="button"
                          onClick={() =>
                            void patchVisa(
                              activeVisa,
                              {
                                correctionInformedAt: new Date().toISOString(),
                              },
                              `48h correction informed for ${activeVisa.applicationRef}`,
                            )
                          }
                          className="rounded-full bg-[var(--fy-card)] px-3 py-1.5 text-[11px] font-bold text-[var(--fy-ink)] ring-1 ring-[var(--fy-line-strong)] hover:bg-[var(--fy-panel)] cursor-pointer"
                        >
                          Mark Informed Now
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Progress Stage Stepper + Blacklist Hold / Reject */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[var(--fy-ink)]">
                      Processing Stage Stepper
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          void patchVisa(
                            activeVisa,
                            { status: "BLACKLIST_HOLD" },
                            `${activeVisa.applicationRef} flagged Blacklist Hold`,
                          )
                        }
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer",
                          activeVisa.status === "BLACKLIST_HOLD"
                            ? "border-[var(--fy-danger-bd)] bg-[var(--fy-danger-bg)] text-[var(--fy-danger-fg)]"
                            : "border-[var(--fy-line)] bg-[var(--fy-panel)] text-[var(--fy-muted)] hover:text-[var(--fy-danger-fg)]",
                        )}
                      >
                        <ShieldAlert className="h-3 w-3" strokeWidth={1.75} />
                        <span>Blacklist Hold</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void patchVisa(
                            activeVisa,
                            { status: "REJECTED" },
                            `${activeVisa.applicationRef} marked Rejected`,
                          )
                        }
                        className={cn(
                          "rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer",
                          activeVisa.status === "REJECTED"
                            ? "border-[var(--fy-danger-bd)] bg-[var(--fy-danger-bg)] text-[var(--fy-danger-fg)]"
                            : "border-[var(--fy-line)] bg-[var(--fy-panel)] text-[var(--fy-muted)]",
                        )}
                      >
                        Rejected
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {STAGE_STEPPER.map((step, index) => {
                      const currentIdx = STAGE_STEPPER.findIndex(
                        (s) => s.status === activeVisa.status,
                      );
                      const isCurrent = activeVisa.status === step.status;
                      const isDone = currentIdx > index;
                      return (
                        <button
                          key={step.status}
                          type="button"
                          onClick={() =>
                            void patchVisa(
                              activeVisa,
                              { status: step.status },
                              `${activeVisa.applicationRef} -> ${step.label}`,
                            )
                          }
                          className={cn(
                            "flex items-center gap-2 rounded-2xl border px-3 py-2 text-left text-xs font-semibold transition-all cursor-pointer",
                            isCurrent
                              ? "border-[var(--fy-a)] bg-[var(--fy-100)] text-[var(--fy-900)] dark:text-[#e6f7ee]"
                              : isDone
                                ? "border-[var(--fy-success-bd)] bg-[var(--fy-success-bg)] text-[var(--fy-success-fg)]"
                                : "border-[var(--fy-line)] bg-[var(--fy-panel)] text-[var(--fy-muted)] hover:text-[var(--fy-ink)]",
                          )}
                        >
                          {isDone || isCurrent ? (
                            <CheckCircle2
                              className="h-3.5 w-3.5 shrink-0"
                              strokeWidth={1.75}
                            />
                          ) : (
                            <Clock4
                              className="h-3.5 w-3.5 shrink-0"
                              strokeWidth={1.75}
                            />
                          )}
                          <span className="truncate">{step.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Compliance Switches: Advance Fee Paid + OTB Required / Cleared */}
                <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[var(--fy-line)] bg-[var(--fy-panel)] p-4 sm:grid-cols-3">
                  <Switch
                    size="sm"
                    checked={activeVisa.feePaidInAdvance}
                    onCheckedChange={(checked) =>
                      void patchVisa(
                        activeVisa,
                        { feePaidInAdvance: checked },
                        `Advance fee ${checked ? "confirmed" : "pending"} for ${activeVisa.applicationRef}`,
                      )
                    }
                    label="Advance Fee Paid"
                    description="Mandatory before filing"
                  />
                  <Switch
                    size="sm"
                    checked={activeVisa.otbRequired}
                    onCheckedChange={(checked) =>
                      void patchVisa(
                        activeVisa,
                        {
                          otbRequired: checked,
                          ...(checked ? {} : { otbCleared: false }),
                        },
                        `OTB requirement ${checked ? "enabled" : "cleared"} on ${activeVisa.applicationRef}`,
                      )
                    }
                    label="OTB Required"
                    description="Excluded unless cleared"
                  />
                  <Switch
                    size="sm"
                    disabled={!activeVisa.otbRequired}
                    checked={activeVisa.otbCleared}
                    onCheckedChange={(checked) =>
                      void patchVisa(
                        activeVisa,
                        { otbCleared: checked },
                        `OTB ${checked ? "cleared" : "pending"} on ${activeVisa.applicationRef}`,
                      )
                    }
                    label="OTB Cleared"
                    description="Airline PNR updated"
                  />
                </div>

                {/* Interactive VisaDocumentFolder */}
                <div className="space-y-2">
                  <CardTitle
                    title="Interactive Visa Document Pack"
                    subtitle="Click any document card or row to cycle MISSING -> RECEIVED -> VERIFIED (saves live to PostgreSQL)"
                    icon={<FileCheck2 className="h-4 w-4" strokeWidth={1.75} />}
                  />
                  <VisaDocumentFolder
                    key={activeVisa.id}
                    title={`${activeVisa.country} · ${activeVisa.applicationRef}`}
                    subtitle={`Applicant: ${activeVisa.lead?.customerName ?? "Traveler"} · Click docs to verify`}
                    documents={activeVisa.documentChecklist}
                    interactive
                    defaultOpen
                    onToggleDoc={(docKey) =>
                      handleToggleChecklistDoc(activeVisa, docKey)
                    }
                  />
                </div>

                {/* Embassy & Compliance Remarks */}
                <div className="space-y-2 border-t border-[var(--fy-line)] pt-4">
                  <label
                    htmlFor="visa-desk-remarks"
                    className="block text-xs font-bold text-[var(--fy-ink)]"
                  >
                    Embassy &amp; Blacklist Hold Remarks
                  </label>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      id="visa-desk-remarks"
                      type="text"
                      value={activeRemarksValue}
                      onChange={(e) => {
                        setRemarksVisaId(activeVisa.id);
                        setRemarksDraft(e.target.value);
                      }}
                      placeholder="Add GDRFA/VFS note, rescan request, or OTB PNR reference..."
                      className="flex-1 rounded-xl border border-[var(--fy-line)] bg-[var(--fy-panel)] px-3 py-2 text-xs text-[var(--fy-ink)] focus:border-[var(--fy-a)] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        void patchVisa(
                          activeVisa,
                          { embassyRemarks: activeRemarksValue.trim() || null },
                          `Updated remarks on ${activeVisa.applicationRef}`,
                        )
                      }
                      className="fy-ghost px-4 py-2 text-xs font-semibold"
                    >
                      Save Remarks
                    </button>
                  </div>
                </div>
              </Card>
            </div>
          )}
        </div>
      )}

      <QuickVisaModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        teamUsers={teamUsers}
        onSaved={(saved) => {
          setSelectedVisaId(saved.id);
          void loadVisas();
          void refreshBadges();
        }}
      />

      <LeadIntelligenceDrawer
        leadId={drawerLeadId}
        onClose={() => setDrawerLeadId(null)}
        teamUsers={teamUsers}
        onLeadChanged={() => {
          void loadVisas();
          void refreshBadges();
        }}
      />
    </div>
  );
}

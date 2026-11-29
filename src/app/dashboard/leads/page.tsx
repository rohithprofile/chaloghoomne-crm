"use client";

import {
  Calendar,
  Columns3,
  Edit3,
  ExternalLink,
  List,
  MoreHorizontal,
  Phone,
  Plus,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
} from "react";
import { useCrmRealtime, useCrmShell } from "@/components/crm/CrmShell";
import { LeadIntelligenceDrawer } from "@/components/crm/LeadIntelligenceDrawer";
import { LeadFormModal } from "@/components/crm/LeadModals";
import {
  INQUIRY_TYPE_LABELS,
  LEAD_SOURCE_LABELS,
  LEAD_STATUS_META,
  LEAD_STATUS_ORDER,
  apiFetch,
  formatDate,
  unwrapList,
  type LeadRecord,
  type TeamUserRecord,
  type TourPackageRecord,
} from "@/components/crm/crm-format";
import {
  Card,
  Magnetic,
  Seg,
  StatusPill,
  ViewHead,
} from "@/components/ui/fernly-primitives";
import { broadcastLocalSync } from "@/hooks/useRealtimeSync";
import { cn, formatInr } from "@/lib/utils";
import type { LeadSourceType, LeadStatusType } from "@/types/crm";

export default function LeadsPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-[var(--fy-muted)]">
          Loading leads workspace...
        </div>
      }
    >
      <LeadsWorkspace />
    </Suspense>
  );
}

function LeadsWorkspace() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { searchQuery, setSearchQuery } = useCrmShell();
  const { lastEvent, refreshBadges } = useCrmRealtime();

  const urlLeadId = searchParams.get("leadId");
  const urlStatus = searchParams.get("status") as LeadStatusType | null;

  const [viewMode, setViewMode] = useState<"kanban" | "table">("kanban");
  const [statusFilter, setStatusFilter] = useState<string>(urlStatus ?? "");
  const [sourceFilter, setSourceFilter] = useState<string>("");

  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [packages, setPackages] = useState<TourPackageRecord[]>([]);
  const [teamUsers, setTeamUsers] = useState<TeamUserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(
    urlLeadId,
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<LeadRecord | null>(null);

  const [dragLeadId, setDragLeadId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<LeadStatusType | null>(
    null,
  );
  const [menuOpenLeadId, setMenuOpenLeadId] = useState<string | null>(null);
  const menuContainerRef = useRef<HTMLDivElement>(null);

  const activeDrawerLeadId = selectedLeadId ?? urlLeadId;

  const fetchAll = useCallback(async () => {
    try {
      const [leadsRes, pkgRes, usersRes] = await Promise.all([
        apiFetch<unknown>("/api/leads"),
        apiFetch<unknown>("/api/packages"),
        apiFetch<unknown>("/api/admin/users"),
      ]);
      setLeads(unwrapList<LeadRecord>(leadsRes, ["leads"]));
      setPackages(unwrapList<TourPackageRecord>(pkgRes, ["packages"]));
      setTeamUsers(unwrapList<TeamUserRecord>(usersRes, ["users"]));
      setErrorMsg(null);
    } catch {
      setErrorMsg("Failed to load leads pipeline.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchAll();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchAll]);

  useEffect(() => {
    if (!lastEvent) return;
    if (
      lastEvent.entity === "LEAD" ||
      lastEvent.entity === "BOOKING" ||
      lastEvent.entity === "VISA" ||
      lastEvent.entity === "FOLLOWUP" ||
      lastEvent.entity === "AI"
    ) {
      const timer = window.setTimeout(() => {
        void fetchAll();
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [lastEvent, fetchAll]);

  useEffect(() => {
    if (!menuOpenLeadId) return;
    const onDocClick = (event: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(event.target as Node)
      ) {
        setMenuOpenLeadId(null);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [menuOpenLeadId]);

  const filteredLeads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return leads.filter((lead) => {
      if (statusFilter && lead.status !== statusFilter) return false;
      if (sourceFilter && lead.source !== sourceFilter) return false;
      if (!q) return true;
      return (
        lead.customerName.toLowerCase().includes(q) ||
        lead.referenceCode.toLowerCase().includes(q) ||
        lead.phone.toLowerCase().includes(q) ||
        lead.destinationInterest.toLowerCase().includes(q) ||
        (lead.email?.toLowerCase().includes(q) ?? false) ||
        (lead.package?.title.toLowerCase().includes(q) ?? false)
      );
    });
  }, [leads, searchQuery, statusFilter, sourceFilter]);

  const groupedLeads = useMemo(() => {
    const groups: Record<LeadStatusType, LeadRecord[]> = {
      NEW_ENQUIRY: [],
      CONTACTED: [],
      QUOTED: [],
      NEGOTIATING: [],
      BOOKED: [],
      LOST: [],
    };
    for (const lead of filteredLeads) {
      groups[lead.status].push(lead);
    }
    return groups;
  }, [filteredLeads]);

  const handleMoveStage = async (
    lead: LeadRecord,
    nextStatus: LeadStatusType,
  ) => {
    setMenuOpenLeadId(null);
    if (lead.status === nextStatus) return;

    setLeads((prev) =>
      prev.map((item) =>
        item.id === lead.id ? { ...item, status: nextStatus } : item,
      ),
    );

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
      void refreshBadges();
    } catch {
      void fetchAll();
    }
  };

  const handleDeleteLead = async (lead: LeadRecord) => {
    setMenuOpenLeadId(null);
    try {
      await apiFetch<unknown>(`/api/leads/${lead.id}`, {
        method: "DELETE",
      });
      setLeads((prev) => prev.filter((item) => item.id !== lead.id));
      if (activeDrawerLeadId === lead.id) {
        setSelectedLeadId(null);
        router.replace("/dashboard/leads");
      }
      broadcastLocalSync({
        entity: "LEAD",
        action: "DELETED",
        entityId: lead.id,
        title: `Removed lead ${lead.referenceCode}`,
        detail: lead.customerName,
      });
      void refreshBadges();
    } catch {
      void fetchAll();
    }
  };

  const handleCardDragStart = (
    event: DragEvent<HTMLDivElement>,
    leadId: string,
  ) => {
    event.dataTransfer.setData("text/plain", leadId);
    event.dataTransfer.effectAllowed = "move";
    setDragLeadId(leadId);
  };

  const handleColumnDrop = (
    event: DragEvent<HTMLDivElement>,
    targetStatus: LeadStatusType,
  ) => {
    event.preventDefault();
    const droppedId = event.dataTransfer.getData("text/plain") || dragLeadId;
    setDragLeadId(null);
    setDragOverStage(null);
    if (!droppedId) return;
    const found = leads.find((l) => l.id === droppedId);
    if (found) {
      void handleMoveStage(found, targetStatus);
    }
  };

  const openLeadDrawer = (leadId: string) => {
    setSelectedLeadId(leadId);
  };

  const closeLeadDrawer = () => {
    setSelectedLeadId(null);
    if (urlLeadId) {
      router.replace("/dashboard/leads");
    }
  };

  return (
    <div className="space-y-5">
      <ViewHead
        eyebrow="Pipeline & Concierge Triage"
        title="Leads Pipeline"
        subtitle="Drag leads across stages or open any card for Gemini AI lead scoring, WhatsApp drafting, and visa conversion."
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <Seg
              value={viewMode}
              onChange={setViewMode}
              layoutId="leads-view-seg"
              options={[
                {
                  value: "kanban",
                  label: "Kanban",
                  icon: <Columns3 className="h-3.5 w-3.5" strokeWidth={1.75} />,
                },
                {
                  value: "table",
                  label: "Table",
                  icon: <List className="h-3.5 w-3.5" strokeWidth={1.75} />,
                },
              ]}
            />
            <Magnetic>
              <button
                type="button"
                onClick={() => {
                  setEditingLead(null);
                  setModalOpen(true);
                }}
                className="fy-primary px-4 py-2 text-xs"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Add Lead</span>
              </button>
            </Magnetic>
          </div>
        }
      />

      {/* Filter Bar */}
      <Card padding="sm" className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Filter by customer, CG-LD ref, phone, destination..."
          aria-label="Filter leads"
          className="h-9 min-w-[220px] flex-1 rounded-full border border-[var(--fy-line)] bg-[var(--fy-panel)] px-3.5 text-xs text-[var(--fy-ink)] placeholder:text-[var(--fy-soft)] focus:border-[var(--fy-a)] focus:outline-none"
        />

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by status"
          className="h-9 rounded-full border border-[var(--fy-line)] bg-[var(--fy-panel)] px-3 text-xs font-medium text-[var(--fy-ink)] focus:border-[var(--fy-a)] focus:outline-none"
        >
          <option value="">All Stages ({leads.length})</option>
          {LEAD_STATUS_ORDER.map((st) => (
            <option key={st} value={st}>
              {LEAD_STATUS_META[st].label} (
              {leads.filter((l) => l.status === st).length})
            </option>
          ))}
        </select>

        <select
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value)}
          aria-label="Filter by source"
          className="h-9 rounded-full border border-[var(--fy-line)] bg-[var(--fy-panel)] px-3 text-xs font-medium text-[var(--fy-ink)] focus:border-[var(--fy-a)] focus:outline-none"
        >
          <option value="">All Sources</option>
          {(Object.keys(LEAD_SOURCE_LABELS) as LeadSourceType[]).map((src) => (
            <option key={src} value={src}>
              {LEAD_SOURCE_LABELS[src]}
            </option>
          ))}
        </select>

        {(statusFilter || sourceFilter || searchQuery) && (
          <button
            type="button"
            onClick={() => {
              setStatusFilter("");
              setSourceFilter("");
              setSearchQuery("");
            }}
            className="fy-ghost h-9 px-3 text-xs"
          >
            Reset
          </button>
        )}
      </Card>

      {errorMsg && (
        <div className="rounded-2xl border border-[var(--fy-danger-bd)] bg-[var(--fy-danger-bg)] px-4 py-3 text-xs text-[var(--fy-danger-fg)]">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-[var(--fy-line)] bg-[var(--fy-card)] py-16 text-center text-sm text-[var(--fy-muted)]">
          Loading pipeline leads...
        </div>
      ) : viewMode === "kanban" ? (
        <div className="fy-kanban">
          {LEAD_STATUS_ORDER.map((stage) => {
            const stageLeads = groupedLeads[stage];
            const meta = LEAD_STATUS_META[stage];
            const isDropTarget = dragOverStage === stage;
            return (
              <div
                key={stage}
                onDragOver={(event) => {
                  event.preventDefault();
                  if (dragOverStage !== stage) setDragOverStage(stage);
                }}
                onDragLeave={() => {
                  if (dragOverStage === stage) setDragOverStage(null);
                }}
                onDrop={(event) => handleColumnDrop(event, stage)}
                className={cn(
                  "flex min-h-[420px] flex-col rounded-[22px] border border-[var(--fy-line)] bg-[var(--fy-panel)] p-3 transition-colors",
                  isDropTarget &&
                    "border-[var(--fy-a)] bg-[var(--fy-100)]/55 ring-1 ring-[var(--fy-a)]",
                )}
              >
                <div className="mb-3 flex items-center justify-between gap-2 px-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={cn("h-2.5 w-2.5 rounded-full", meta.dotClass)}
                    />
                    <span className="text-xs font-bold tracking-tight text-[var(--fy-ink)]">
                      {meta.label}
                    </span>
                  </div>
                  <span className="rounded-full bg-[var(--fy-card)] px-2 py-0.5 text-[11px] font-bold text-[var(--fy-muted)] ring-1 ring-[var(--fy-line)] fy-nums">
                    {stageLeads.length}
                  </span>
                </div>

                <div className="flex flex-1 flex-col gap-2.5">
                  {stageLeads.length === 0 ? (
                    <div className="flex flex-1 items-center justify-center rounded-2xl border border-dashed border-[var(--fy-line)] p-4 text-center text-[11px] text-[var(--fy-soft)]">
                      Drop lead here
                    </div>
                  ) : (
                    stageLeads.map((lead) => (
                      <div
                        key={lead.id}
                        draggable
                        onDragStart={(e) => handleCardDragStart(e, lead.id)}
                        onDragEnd={() => {
                          setDragLeadId(null);
                          setDragOverStage(null);
                        }}
                        onClick={() => openLeadDrawer(lead.id)}
                        className={cn(
                          "group relative cursor-pointer rounded-2xl border border-[var(--fy-line)] bg-[var(--fy-card)] p-3.5 shadow-[var(--fy-shadow)] transition-all hover:-translate-y-0.5 hover:border-[var(--fy-line-strong)]",
                          dragLeadId === lead.id && "opacity-55",
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="rounded-full bg-[var(--fy-panel)] px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--fy-muted)]">
                            {lead.referenceCode}
                          </span>

                          <div
                            ref={
                              menuOpenLeadId === lead.id
                                ? menuContainerRef
                                : undefined
                            }
                            className="relative"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              aria-label={`Stage actions for ${lead.customerName}`}
                              onClick={() =>
                                setMenuOpenLeadId((prev) =>
                                  prev === lead.id ? null : lead.id,
                                )
                              }
                              className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[var(--fy-soft)] hover:bg-[var(--fy-panel)] hover:text-[var(--fy-ink)] cursor-pointer"
                            >
                              <MoreHorizontal
                                className="h-3.5 w-3.5"
                                strokeWidth={1.75}
                              />
                            </button>

                            {menuOpenLeadId === lead.id && (
                              <div className="absolute right-0 top-7 z-30 w-48 overflow-hidden rounded-2xl border border-[var(--fy-line-strong)] bg-[var(--fy-card)] p-1.5 shadow-[var(--fy-shadow-lg)]">
                                <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-[var(--fy-soft)]">
                                  Move Stage
                                </div>
                                {LEAD_STATUS_ORDER.filter(
                                  (s) => s !== lead.status,
                                ).map((target) => (
                                  <button
                                    key={target}
                                    type="button"
                                    onClick={() =>
                                      void handleMoveStage(lead, target)
                                    }
                                    className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs font-medium text-[var(--fy-ink)] hover:bg-[var(--fy-panel)] cursor-pointer"
                                  >
                                    <span
                                      className={cn(
                                        "h-2 w-2 rounded-full",
                                        LEAD_STATUS_META[target].dotClass,
                                      )}
                                    />
                                    <span>
                                      {LEAD_STATUS_META[target].label}
                                    </span>
                                  </button>
                                ))}
                                <div className="my-1 border-t border-[var(--fy-line)]" />
                                <button
                                  type="button"
                                  onClick={() => {
                                    setMenuOpenLeadId(null);
                                    setEditingLead(lead);
                                    setModalOpen(true);
                                  }}
                                  className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs font-medium text-[var(--fy-ink)] hover:bg-[var(--fy-panel)] cursor-pointer"
                                >
                                  <Edit3
                                    className="h-3.5 w-3.5"
                                    strokeWidth={1.75}
                                  />
                                  <span>Edit Details</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteLead(lead)}
                                  className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs font-medium text-[var(--fy-danger-fg)] hover:bg-[var(--fy-danger-bg)] cursor-pointer"
                                >
                                  <Trash2
                                    className="h-3.5 w-3.5"
                                    strokeWidth={1.75}
                                  />
                                  <span>Delete Lead</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </div>

                        <h3 className="mt-2 truncate text-sm font-bold text-[var(--fy-ink)]">
                          {lead.customerName}
                        </h3>
                        <p className="mt-0.5 truncate text-xs font-medium text-[var(--fy-a)]">
                          {lead.destinationInterest}
                        </p>

                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--fy-muted)]">
                          <span className="rounded-md bg-[var(--fy-panel)] px-1.5 py-0.5">
                            {LEAD_SOURCE_LABELS[lead.source]}
                          </span>
                          <span className="rounded-md bg-[var(--fy-panel)] px-1.5 py-0.5 fy-nums">
                            {lead.travelersCount} pax
                          </span>
                          {lead.budgetInr !== null && (
                            <span className="rounded-md bg-[var(--fy-panel)] px-1.5 py-0.5 font-semibold text-[var(--fy-ink)] fy-nums">
                              {formatInr(lead.budgetInr)}
                            </span>
                          )}
                        </div>

                        <div className="mt-3 flex items-center justify-between border-t border-[var(--fy-line)] pt-2 text-[11px] text-[var(--fy-muted)]">
                          <span className="inline-flex items-center gap-1 fy-nums">
                            <Calendar className="h-3 w-3" strokeWidth={1.75} />
                            {formatDate(lead.travelDate)}
                          </span>
                          {lead.aiSummaryJson ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-[var(--fy-a)]">
                              <Sparkles
                                className="h-3 w-3"
                                strokeWidth={1.75}
                              />
                              {lead.aiSummaryJson.temperature}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[var(--fy-soft)] group-hover:text-[var(--fy-a)]">
                              <span>Open</span>
                              <ExternalLink
                                className="h-3 w-3"
                                strokeWidth={1.75}
                              />
                            </span>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead className="border-b border-[var(--fy-line)] bg-[var(--fy-panel)] text-[11px] font-semibold uppercase tracking-wider text-[var(--fy-muted)]">
                <tr>
                  <th className="px-4 py-3">Customer &amp; Ref</th>
                  <th className="px-4 py-3">Destination &amp; Package</th>
                  <th className="px-4 py-3">Source / Type</th>
                  <th className="px-4 py-3">Travel &amp; Budget</th>
                  <th className="px-4 py-3">Stage</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--fy-line)]">
                {filteredLeads.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-12 text-center text-sm text-[var(--fy-muted)]"
                    >
                      No leads match your current filters.
                    </td>
                  </tr>
                ) : (
                  filteredLeads.map((lead) => (
                    <tr
                      key={lead.id}
                      onClick={() => openLeadDrawer(lead.id)}
                      className="cursor-pointer transition-colors hover:bg-[var(--fy-panel)]/70"
                    >
                      <td className="px-4 py-3.5">
                        <div className="font-mono text-[11px] text-[var(--fy-muted)]">
                          {lead.referenceCode}
                        </div>
                        <div className="mt-0.5 text-sm font-bold text-[var(--fy-ink)]">
                          {lead.customerName}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1 text-[11px] text-[var(--fy-muted)] fy-nums">
                          <Phone className="h-3 w-3" strokeWidth={1.75} />
                          <span>{lead.phone}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-[var(--fy-ink)]">
                          {lead.destinationInterest}
                        </div>
                        <div className="mt-0.5 text-[11px] text-[var(--fy-muted)]">
                          {lead.package?.title ?? "Custom / No package"}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-medium text-[var(--fy-ink)]">
                          {LEAD_SOURCE_LABELS[lead.source]}
                        </div>
                        <div className="mt-0.5 text-[11px] text-[var(--fy-muted)]">
                          {INQUIRY_TYPE_LABELS[lead.inquiryType]}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 fy-nums">
                        <div className="font-semibold text-[var(--fy-ink)]">
                          {lead.budgetInr !== null
                            ? formatInr(lead.budgetInr)
                            : "Open budget"}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[var(--fy-muted)]">
                          <Users className="h-3 w-3" strokeWidth={1.75} />
                          <span>
                            {lead.travelersCount} pax ·{" "}
                            {formatDate(lead.travelDate)}
                          </span>
                        </div>
                      </td>
                      <td
                        className="px-4 py-3.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          <StatusPill
                            tone={LEAD_STATUS_META[lead.status].tone}
                            dot
                          >
                            {LEAD_STATUS_META[lead.status].shortLabel}
                          </StatusPill>
                          <select
                            aria-label={`Change stage for ${lead.customerName}`}
                            value={lead.status}
                            onChange={(e) =>
                              void handleMoveStage(
                                lead,
                                e.target.value as LeadStatusType,
                              )
                            }
                            className="h-7 cursor-pointer rounded-full border border-[var(--fy-line)] bg-[var(--fy-panel)] px-2.5 text-[11px] font-medium text-[var(--fy-ink)] transition-colors hover:border-[var(--fy-line-strong)] focus:border-[var(--fy-a)] focus:outline-none"
                          >
                            {LEAD_STATUS_ORDER.map((st) => (
                              <option key={st} value={st}>
                                {LEAD_STATUS_META[st].label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </td>
                      <td
                        className="px-4 py-3.5 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openLeadDrawer(lead.id)}
                            className="fy-ghost px-2.5 py-1 text-[11px]"
                          >
                            AI &amp; Details
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingLead(lead);
                              setModalOpen(true);
                            }}
                            aria-label={`Edit ${lead.customerName}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[var(--fy-line)] bg-[var(--fy-card)] text-[var(--fy-muted)] hover:text-[var(--fy-ink)] cursor-pointer"
                          >
                            <Edit3 className="h-3.5 w-3.5" strokeWidth={1.75} />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteLead(lead)}
                            aria-label={`Delete ${lead.customerName}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[var(--fy-line)] bg-[var(--fy-card)] text-[var(--fy-muted)] hover:border-[var(--fy-danger-bd)] hover:text-[var(--fy-danger-fg)] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Slide-Over AI & Lead Detail Drawer */}
      <LeadIntelligenceDrawer
        leadId={activeDrawerLeadId}
        onClose={closeLeadDrawer}
        packages={packages}
        teamUsers={teamUsers}
        onLeadChanged={() => {
          void fetchAll();
          void refreshBadges();
        }}
      />

      {/* Add / Edit Lead Modal */}
      <LeadFormModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingLead(null);
        }}
        initialLead={editingLead}
        packages={packages}
        teamUsers={teamUsers}
        onSaved={() => {
          void fetchAll();
          void refreshBadges();
        }}
      />
    </div>
  );
}

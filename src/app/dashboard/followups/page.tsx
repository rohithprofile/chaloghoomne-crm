"use client";

import {
  CalendarClock,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  Mail,
  MessageSquare,
  Phone,
  Plus,
  Trash2,
  Users,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useCrmRealtime, useCrmShell } from "@/components/crm/CrmShell";
import { LeadIntelligenceDrawer } from "@/components/crm/LeadIntelligenceDrawer";
import {
  ApiClientError,
  FOLLOWUP_CHANNEL_LABELS,
  FOLLOWUP_STATUS_META,
  apiFetch,
  formatDateTime,
  toDatetimeLocalValue,
  unwrapList,
  type FollowUpRecord,
  type LeadRecord,
  type TeamUserRecord,
} from "@/components/crm/crm-format";
import {
  Card,
  Magnetic,
  ModalDialog,
  Seg,
  StatusPill,
  ViewHead,
} from "@/components/ui/fernly-primitives";
import { broadcastLocalSync } from "@/hooks/useRealtimeSync";
import type { FollowUpChannelType } from "@/types/crm";

type FollowUpBucket = "overdue" | "today" | "upcoming" | "completed" | "all";

const INPUT_CLASS =
  "w-full rounded-xl border border-[var(--fy-line)] bg-[var(--fy-panel)] px-3 py-2 text-sm text-[var(--fy-ink)] placeholder:text-[var(--fy-soft)] focus:border-[var(--fy-a)] focus:bg-[var(--fy-card)] focus:outline-none";

function ChannelIcon({ channel }: { channel: FollowUpChannelType }) {
  switch (channel) {
    case "WHATSAPP":
      return <MessageSquare className="h-4 w-4" strokeWidth={1.75} />;
    case "CALL":
      return <Phone className="h-4 w-4" strokeWidth={1.75} />;
    case "EMAIL":
      return <Mail className="h-4 w-4" strokeWidth={1.75} />;
    case "MEETING":
      return <Users className="h-4 w-4" strokeWidth={1.75} />;
  }
}

export default function FollowUpsPage() {
  const { searchQuery } = useCrmShell();
  const { lastEvent, refreshBadges } = useCrmRealtime();

  const [bucket, setBucket] = useState<FollowUpBucket>("overdue");
  const [followUps, setFollowUps] = useState<FollowUpRecord[]>([]);
  const [allCounts, setAllCounts] = useState<{
    overdue: number;
    today: number;
    upcoming: number;
    completed: number;
    all: number;
  }>({ overdue: 0, today: 0, upcoming: 0, completed: 0, all: 0 });
  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [teamUsers, setTeamUsers] = useState<TeamUserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [endOfTodayMs, setEndOfTodayMs] = useState(() => {
    const d = new Date();
    d.setHours(23, 59, 59, 999);
    return d.getTime();
  });

  // Modals
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [completingItem, setCompletingItem] = useState<FollowUpRecord | null>(
    null,
  );
  const [reschedulingItem, setReschedulingItem] =
    useState<FollowUpRecord | null>(null);
  const [drawerLeadId, setDrawerLeadId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [bucketRes, allRes, leadsRes, usersRes] = await Promise.all([
        apiFetch<unknown>(`/api/followups?bucket=${bucket}`),
        apiFetch<unknown>("/api/followups?bucket=all"),
        apiFetch<unknown>("/api/leads"),
        apiFetch<unknown>("/api/admin/users"),
      ]);

      const rows = unwrapList<FollowUpRecord>(bucketRes, ["followUps"]);
      const allRows = unwrapList<FollowUpRecord>(allRes, ["followUps"]);
      setFollowUps(rows);
      setLeads(unwrapList<LeadRecord>(leadsRes, ["leads"]));
      setTeamUsers(unwrapList<TeamUserRecord>(usersRes, ["users"]));

      const now = Date.now();
      const endOfToday = new Date(now);
      endOfToday.setHours(23, 59, 59, 999);
      const endMs = endOfToday.getTime();
      setNowMs(now);
      setEndOfTodayMs(endMs);

      let overdue = 0;
      let today = 0;
      let upcoming = 0;
      let completed = 0;
      for (const item of allRows) {
        if (item.status === "COMPLETED") {
          completed += 1;
        } else if (item.status === "PENDING") {
          const t = new Date(item.scheduledAt).getTime();
          if (t < now) overdue += 1;
          else if (t <= endMs) today += 1;
          else upcoming += 1;
        }
      }
      setAllCounts({
        overdue,
        today,
        upcoming,
        completed,
        all: allRows.length,
      });
      setErrorMsg(null);
    } catch {
      setErrorMsg("Unable to load follow-up schedule.");
    } finally {
      setLoading(false);
    }
  }, [bucket]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadData();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadData]);

  useEffect(() => {
    if (!lastEvent) return;
    if (lastEvent.entity === "FOLLOWUP" || lastEvent.entity === "LEAD") {
      const timer = window.setTimeout(() => {
        void loadData();
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [lastEvent, loadData]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return followUps;
    return followUps.filter(
      (item) =>
        item.remarks.toLowerCase().includes(q) ||
        (item.outcome?.toLowerCase().includes(q) ?? false) ||
        (item.lead?.customerName.toLowerCase().includes(q) ?? false) ||
        (item.lead?.referenceCode.toLowerCase().includes(q) ?? false) ||
        (item.lead?.destinationInterest.toLowerCase().includes(q) ?? false),
    );
  }, [followUps, searchQuery]);

  const handleDelete = async (item: FollowUpRecord) => {
    try {
      await apiFetch<unknown>(`/api/followups/${item.id}`, {
        method: "DELETE",
      });
      broadcastLocalSync({
        entity: "FOLLOWUP",
        action: "DELETED",
        entityId: item.id,
        title: "Follow-up removed",
        detail: item.lead?.customerName ?? undefined,
      });
      await loadData();
      void refreshBadges();
    } catch {
      void loadData();
    }
  };

  const resolveStripeTone = (item: FollowUpRecord): string => {
    if (item.status === "COMPLETED") return "success";
    if (item.status === "CANCELLED") return "neutral";
    const t = new Date(item.scheduledAt).getTime();
    if (t < nowMs) return "danger";
    if (t <= endOfTodayMs) return "warn";
    return "info";
  };

  return (
    <div className="space-y-5">
      <ViewHead
        eyebrow="Advisor Execution Queue"
        title="Follow-ups & Reminders"
        subtitle="Track overdue callbacks, today's scheduled WhatsApp quotes, and outcome logs across every traveler."
        actions={
          <Magnetic>
            <button
              type="button"
              onClick={() => setScheduleOpen(true)}
              className="fy-primary px-4 py-2 text-xs"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Schedule Follow-up</span>
            </button>
          </Magnetic>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Seg
          value={bucket}
          onChange={setBucket}
          layoutId="followups-bucket-seg"
          className="max-w-full overflow-x-auto fy-noscroll"
          options={[
            { value: "overdue", label: "Overdue", count: allCounts.overdue },
            { value: "today", label: "Today", count: allCounts.today },
            { value: "upcoming", label: "Upcoming", count: allCounts.upcoming },
            {
              value: "completed",
              label: "Completed",
              count: allCounts.completed,
            },
            { value: "all", label: "All", count: allCounts.all },
          ]}
        />
      </div>

      {errorMsg && (
        <div className="rounded-2xl border border-[var(--fy-danger-bd)] bg-[var(--fy-danger-bg)] px-4 py-3 text-xs text-[var(--fy-danger-fg)]">
          {errorMsg}
        </div>
      )}

      <Card>
        {loading ? (
          <div className="py-12 text-center text-sm text-[var(--fy-muted)]">
            Loading follow-ups...
          </div>
        ) : filteredRows.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
            <CalendarClock
              className="h-8 w-8 text-[var(--fy-soft)]"
              strokeWidth={1.75}
            />
            <div className="text-sm font-semibold text-[var(--fy-ink)]">
              No follow-ups in this bucket
            </div>
            <p className="text-xs text-[var(--fy-muted)]">
              Switch tabs above or schedule a new follow-up reminder.
            </p>
          </div>
        ) : (
          <div className="fy-agenda">
            {filteredRows.map((item) => (
              <div
                key={item.id}
                className="fy-evt flex-col sm:flex-row sm:items-center"
                data-tone={resolveStripeTone(item)}
              >
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--fy-card)] text-[var(--fy-700)] ring-1 ring-[var(--fy-line)] dark:text-[#98e8be]">
                    <ChannelIcon channel={item.channel} />
                  </span>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-[var(--fy-ink)]">
                        {FOLLOWUP_CHANNEL_LABELS[item.channel]}
                      </span>
                      <StatusPill
                        tone={FOLLOWUP_STATUS_META[item.status].tone}
                        dot
                      >
                        {FOLLOWUP_STATUS_META[item.status].label}
                      </StatusPill>
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--fy-muted)] fy-nums">
                        <Clock className="h-3 w-3" strokeWidth={1.75} />
                        {formatDateTime(item.scheduledAt)}
                      </span>
                      {item.assignedTo && (
                        <span className="text-[11px] text-[var(--fy-soft)]">
                          · {item.assignedTo.name}
                        </span>
                      )}
                    </div>

                    {item.lead && (
                      <button
                        type="button"
                        onClick={() => setDrawerLeadId(item.lead!.id)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[var(--fy-line)] bg-[var(--fy-card)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--fy-ink)] transition-colors hover:border-[var(--fy-a)] cursor-pointer"
                      >
                        <span className="font-mono text-[var(--fy-muted)]">
                          {item.lead.referenceCode}
                        </span>
                        <span>{item.lead.customerName}</span>
                        <span className="text-[var(--fy-a)]">
                          · {item.lead.destinationInterest}
                        </span>
                        <ExternalLink
                          className="h-3 w-3 text-[var(--fy-soft)]"
                          strokeWidth={1.75}
                        />
                      </button>
                    )}

                    <p className="text-xs leading-relaxed text-[var(--fy-ink-2)]">
                      {item.remarks}
                    </p>

                    {item.outcome && (
                      <div className="rounded-xl bg-[var(--fy-card)] px-3 py-1.5 text-[11px] text-[var(--fy-muted)] ring-1 ring-[var(--fy-line)]">
                        <span className="font-semibold text-[var(--fy-ink)]">
                          Outcome:{" "}
                        </span>
                        <span>{item.outcome}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2 self-end sm:self-center">
                  {item.status === "PENDING" && (
                    <>
                      <button
                        type="button"
                        onClick={() => setReschedulingItem(item)}
                        className="fy-ghost px-3 py-1.5 text-xs"
                      >
                        Reschedule
                      </button>
                      <button
                        type="button"
                        onClick={() => setCompletingItem(item)}
                        className="fy-primary px-3.5 py-1.5 text-xs"
                      >
                        <CheckCircle2
                          className="h-3.5 w-3.5"
                          strokeWidth={1.75}
                        />
                        <span>Mark Complete</span>
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleDelete(item)}
                    aria-label="Delete follow-up"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--fy-line)] bg-[var(--fy-card)] text-[var(--fy-muted)] hover:border-[var(--fy-danger-bd)] hover:text-[var(--fy-danger-fg)] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Schedule New Follow-Up Modal */}
      <ModalDialog
        open={scheduleOpen}
        onClose={() => setScheduleOpen(false)}
        title="Schedule Follow-up Reminder"
        subtitle="Create a tracked WhatsApp, call, email, or meeting task linked to any lead"
      >
        <ScheduleFollowUpBody
          leads={leads}
          teamUsers={teamUsers}
          onClose={() => setScheduleOpen(false)}
          onSaved={() => {
            void loadData();
            void refreshBadges();
          }}
        />
      </ModalDialog>

      {/* Complete with Outcome Note Modal */}
      <ModalDialog
        open={Boolean(completingItem)}
        onClose={() => setCompletingItem(null)}
        title="Complete Follow-up & Log Outcome"
        subtitle={
          completingItem?.lead
            ? `${completingItem.lead.customerName} (${completingItem.lead.referenceCode})`
            : undefined
        }
      >
        {completingItem && (
          <CompleteFollowUpBody
            key={completingItem.id}
            item={completingItem}
            onClose={() => setCompletingItem(null)}
            onSaved={() => {
              void loadData();
              void refreshBadges();
            }}
          />
        )}
      </ModalDialog>

      {/* Reschedule Modal */}
      <ModalDialog
        open={Boolean(reschedulingItem)}
        onClose={() => setReschedulingItem(null)}
        title="Reschedule Follow-up"
        subtitle={
          reschedulingItem?.lead
            ? `${reschedulingItem.lead.customerName} (${reschedulingItem.lead.referenceCode})`
            : undefined
        }
      >
        {reschedulingItem && (
          <RescheduleFollowUpBody
            key={reschedulingItem.id}
            item={reschedulingItem}
            onClose={() => setReschedulingItem(null)}
            onSaved={() => {
              void loadData();
              void refreshBadges();
            }}
          />
        )}
      </ModalDialog>

      <LeadIntelligenceDrawer
        leadId={drawerLeadId}
        onClose={() => setDrawerLeadId(null)}
        teamUsers={teamUsers}
        onLeadChanged={() => {
          void loadData();
          void refreshBadges();
        }}
      />
    </div>
  );
}

function ScheduleFollowUpBody({
  leads,
  teamUsers,
  onClose,
  onSaved,
}: {
  leads: LeadRecord[];
  teamUsers: TeamUserRecord[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [leadId, setLeadId] = useState(leads[0]?.id ?? "");
  const [channel, setChannel] = useState<FollowUpChannelType>("WHATSAPP");
  const [scheduledAt, setScheduledAt] = useState(() =>
    toDatetimeLocalValue(new Date(Date.now() + 2 * 3600_000)),
  );
  const [assignedToId, setAssignedToId] = useState("");
  const [remarks, setRemarks] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!leadId) {
      setErrorMsg("Please select a lead.");
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await apiFetch<unknown>("/api/followups", {
        method: "POST",
        body: JSON.stringify({
          leadId,
          channel,
          scheduledAt: new Date(scheduledAt).toISOString(),
          assignedToId: assignedToId || null,
          remarks: remarks.trim(),
          status: "PENDING",
        }),
      });
      broadcastLocalSync({
        entity: "FOLLOWUP",
        action: "CREATED",
        entityId: leadId,
        title: `Scheduled ${FOLLOWUP_CHANNEL_LABELS[channel]} follow-up`,
        detail: remarks.trim().slice(0, 80),
      });
      onSaved();
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError
          ? err.message
          : "Unable to schedule follow-up.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      {errorMsg && (
        <div className="rounded-xl border border-[var(--fy-danger-bd)] bg-[var(--fy-danger-bg)] px-3 py-2 text-xs text-[var(--fy-danger-fg)]">
          {errorMsg}
        </div>
      )}

      <div>
        <label className="mb-1 block text-xs font-semibold text-[var(--fy-ink-2)]">
          Customer Lead *
        </label>
        <select
          required
          value={leadId}
          onChange={(e) => setLeadId(e.target.value)}
          className={INPUT_CLASS}
        >
          <option value="">Select lead...</option>
          {leads.map((l) => (
            <option key={l.id} value={l.id}>
              {l.referenceCode} · {l.customerName} ({l.destinationInterest})
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--fy-ink-2)]">
            Channel
          </label>
          <select
            value={channel}
            onChange={(e) =>
              setChannel(e.target.value as FollowUpChannelType)
            }
            className={INPUT_CLASS}
          >
            {(
              Object.keys(FOLLOWUP_CHANNEL_LABELS) as FollowUpChannelType[]
            ).map((ch) => (
              <option key={ch} value={ch}>
                {FOLLOWUP_CHANNEL_LABELS[ch]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--fy-ink-2)]">
            Scheduled Time *
          </label>
          <input
            type="datetime-local"
            required
            value={scheduledAt}
            onChange={(e) => setScheduledAt(e.target.value)}
            className={INPUT_CLASS}
          />
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-[var(--fy-ink-2)]">
          Assigned Advisor
        </label>
        <select
          value={assignedToId}
          onChange={(e) => setAssignedToId(e.target.value)}
          className={INPUT_CLASS}
        >
          <option value="">Current advisor (default)</option>
          {teamUsers
            .filter((u) => u.isActive)
            .map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
        </select>
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-[var(--fy-ink-2)]">
          Remarks / Task Goal *
        </label>
        <textarea
          rows={3}
          required
          value={remarks}
          onChange={(e) => setRemarks(e.target.value)}
          placeholder="e.g., Share revised Dubai hotel options and confirm passport scan before 48h cutoff..."
          className={INPUT_CLASS}
        />
      </div>

      <div className="flex justify-end gap-2 border-t border-[var(--fy-line)] pt-3">
        <button type="button" onClick={onClose} className="fy-ghost px-4 py-2 text-xs">
          Cancel
        </button>
        <button type="submit" disabled={submitting} className="fy-primary px-5 py-2 text-xs">
          {submitting && (
            <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.75} />
          )}
          <span>Schedule Reminder</span>
        </button>
      </div>
    </form>
  );
}

function CompleteFollowUpBody({
  item,
  onClose,
  onSaved,
}: {
  item: FollowUpRecord;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [outcome, setOutcome] = useState(item.outcome ?? "");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiFetch<unknown>(`/api/followups/${item.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          status: "COMPLETED",
          outcome: outcome.trim() || "Completed via Follow-ups Queue.",
        }),
      });
      broadcastLocalSync({
        entity: "FOLLOWUP",
        action: "UPDATED",
        entityId: item.id,
        title: `Completed follow-up for ${item.lead?.customerName ?? "lead"}`,
        detail: outcome.trim() || undefined,
      });
      onSaved();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      <div className="rounded-xl bg-[var(--fy-panel)] p-3 text-xs text-[var(--fy-muted)]">
        {item.remarks}
      </div>
      <div>
        <label className="mb-1 block text-xs font-semibold text-[var(--fy-ink-2)]">
          Outcome Note *
        </label>
        <textarea
          rows={3}
          required
          value={outcome}
          onChange={(e) => setOutcome(e.target.value)}
          placeholder="What did the traveler confirm? Any next step or payment timeline?"
          className={INPUT_CLASS}
        />
      </div>
      <div className="flex justify-end gap-2 border-t border-[var(--fy-line)] pt-3">
        <button type="button" onClick={onClose} className="fy-ghost px-4 py-2 text-xs">
          Cancel
        </button>
        <button type="submit" disabled={submitting} className="fy-primary px-5 py-2 text-xs">
          {submitting && (
            <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.75} />
          )}
          <span>Mark Complete</span>
        </button>
      </div>
    </form>
  );
}

function RescheduleFollowUpBody({
  item,
  onClose,
  onSaved,
}: {
  item: FollowUpRecord;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [scheduledAt, setScheduledAt] = useState(
    toDatetimeLocalValue(item.scheduledAt),
  );
  const [channel, setChannel] = useState<FollowUpChannelType>(item.channel);
  const [remarks, setRemarks] = useState(item.remarks);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiFetch<unknown>(`/api/followups/${item.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          channel,
          scheduledAt: new Date(scheduledAt).toISOString(),
          remarks: remarks.trim(),
        }),
      });
      broadcastLocalSync({
        entity: "FOLLOWUP",
        action: "UPDATED",
        entityId: item.id,
        title: `Rescheduled follow-up for ${item.lead?.customerName ?? "lead"}`,
      });
      onSaved();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--fy-ink-2)]">
            Channel
          </label>
          <select
            value={channel}
            onChange={(e) =>
              setChannel(e.target.value as FollowUpChannelType)
            }
            className={INPUT_CLASS}
          >
            {(
              Object.keys(FOLLOWUP_CHANNEL_LABELS) as FollowUpChannelType[]
            ).map((ch) => (
              <option key={ch} value={ch}>
                {FOLLOWUP_CHANNEL_LABELS[ch]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--fy-ink-2)]">
            New Date &amp; Time *
          </label>
          <input
            type="datetime-local"
            required
            value={scheduledAt}
            onChange={(e) => setScheduledAt(e.target.value)}
            className={INPUT_CLASS}
          />
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-[var(--fy-ink-2)]">
          Remarks
        </label>
        <textarea
          rows={3}
          required
          value={remarks}
          onChange={(e) => setRemarks(e.target.value)}
          className={INPUT_CLASS}
        />
      </div>

      <div className="flex justify-end gap-2 border-t border-[var(--fy-line)] pt-3">
        <button type="button" onClick={onClose} className="fy-ghost px-4 py-2 text-xs">
          Cancel
        </button>
        <button type="submit" disabled={submitting} className="fy-primary px-5 py-2 text-xs">
          {submitting && (
            <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.75} />
          )}
          <span>Save Schedule</span>
        </button>
      </div>
    </form>
  );
}

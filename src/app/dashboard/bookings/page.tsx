"use client";

import {
  Calendar,
  CheckCircle2,
  Edit3,
  ExternalLink,
  IndianRupee,
  Loader2,
  PlaneTakeoff,
  Plus,
  Users,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useCrmRealtime, useCrmShell } from "@/components/crm/CrmShell";
import { LeadIntelligenceDrawer } from "@/components/crm/LeadIntelligenceDrawer";
import { QuickBookingModal } from "@/components/crm/LeadModals";
import {
  ApiClientError,
  BOOKING_STATUS_META,
  PAYMENT_STATUS_META,
  apiFetch,
  formatDate,
  unwrapEntity,
  unwrapList,
  type BookingRecord,
  type LeadRecord,
  type TourPackageRecord,
} from "@/components/crm/crm-format";
import {
  Card,
  CountUp,
  Magnetic,
  ModalDialog,
  Seg,
  StatusPill,
  ViewHead,
} from "@/components/ui/fernly-primitives";
import { broadcastLocalSync } from "@/hooks/useRealtimeSync";
import { formatInr } from "@/lib/utils";
import type { BookingStatusType, PaymentStatusType } from "@/types/crm";

type BookingFilter = "ALL" | BookingStatusType;

const INPUT_CLASS =
  "w-full rounded-xl border border-[var(--fy-line)] bg-[var(--fy-panel)] px-3 py-2 text-sm text-[var(--fy-ink)] focus:border-[var(--fy-a)] focus:bg-[var(--fy-card)] focus:outline-none";

export default function BookingsPage() {
  const { searchQuery } = useCrmShell();
  const { lastEvent, refreshBadges } = useCrmRealtime();

  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [packages, setPackages] = useState<TourPackageRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<BookingFilter>("ALL");
  const [createOpen, setCreateOpen] = useState(false);
  const [editingBooking, setEditingBooking] = useState<BookingRecord | null>(
    null,
  );
  const [drawerLeadId, setDrawerLeadId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [bkRes, leadsRes, pkgRes] = await Promise.all([
        apiFetch<unknown>("/api/bookings"),
        apiFetch<unknown>("/api/leads"),
        apiFetch<unknown>("/api/packages?activeOnly=true"),
      ]);
      setBookings(unwrapList<BookingRecord>(bkRes, ["bookings"]));
      setLeads(unwrapList<LeadRecord>(leadsRes, ["leads"]));
      setPackages(unwrapList<TourPackageRecord>(pkgRes, ["packages"]));
      setErrorMsg(null);
    } catch {
      setErrorMsg("Unable to load bookings ledger.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadData();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadData]);

  useEffect(() => {
    if (!lastEvent) return;
    if (lastEvent.entity === "BOOKING" || lastEvent.entity === "LEAD") {
      const timer = window.setTimeout(() => {
        void loadData();
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [lastEvent, loadData]);

  const metrics = useMemo(() => {
    let totalInr = 0;
    let paidInr = 0;
    let activeCount = 0;
    for (const bk of bookings) {
      if (bk.bookingStatus !== "CANCELLED") {
        totalInr += bk.totalAmountInr;
        paidInr += bk.paidAmountInr;
      }
      if (
        bk.bookingStatus === "CONFIRMED" ||
        bk.bookingStatus === "IN_PROGRESS"
      ) {
        activeCount += 1;
      }
    }
    return {
      totalCount: bookings.length,
      activeCount,
      totalInr,
      paidInr,
      balanceInr: Math.max(0, totalInr - paidInr),
    };
  }, [bookings]);

  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bookings.filter((bk) => {
      if (statusFilter !== "ALL" && bk.bookingStatus !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        bk.bookingRef.toLowerCase().includes(q) ||
        (bk.lead?.customerName.toLowerCase().includes(q) ?? false) ||
        (bk.lead?.referenceCode.toLowerCase().includes(q) ?? false) ||
        (bk.package?.title.toLowerCase().includes(q) ?? false) ||
        (bk.package?.destination.toLowerCase().includes(q) ?? false)
      );
    });
  }, [bookings, statusFilter, searchQuery]);

  return (
    <div className="space-y-5">
      <ViewHead
        eyebrow="Confirmed Ledger & INR Collections"
        title="Bookings Ledger"
        subtitle="Track confirmed trips, repeat bookings per traveler, advance INR collections, and pending balances."
        actions={
          <Magnetic>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="fy-primary px-4 py-2 text-xs"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Create Booking</span>
            </button>
          </Magnetic>
        }
      />

      {/* Revenue Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card variant="hero" className="space-y-1">
          <div className="relative z-10 text-xs font-semibold text-white/75">
            Active &amp; Confirmed Trips
          </div>
          <div className="relative z-10 text-3xl font-extrabold text-white">
            <CountUp value={metrics.activeCount} />
          </div>
          <div className="relative z-10 text-[11px] text-white/75 fy-nums">
            {metrics.totalCount} total ledger entries
          </div>
        </Card>

        <Card className="space-y-1">
          <div className="text-xs font-semibold text-[var(--fy-muted)]">
            Gross Booking Value
          </div>
          <div className="text-2xl font-extrabold text-[var(--fy-ink)]">
            <CountUp value={metrics.totalInr} format={formatInr} />
          </div>
          <div className="text-[11px] text-[var(--fy-muted)]">
            Excludes cancelled trips
          </div>
        </Card>

        <Card className="space-y-1">
          <div className="text-xs font-semibold text-[var(--fy-muted)]">
            Collected INR
          </div>
          <div className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
            <CountUp value={metrics.paidInr} format={formatInr} />
          </div>
          <div className="text-[11px] text-[var(--fy-muted)] fy-nums">
            {metrics.totalInr > 0
              ? `${Math.round((metrics.paidInr / metrics.totalInr) * 100)}% collected`
              : "0% collected"}
          </div>
        </Card>

        <Card className="space-y-1">
          <div className="text-xs font-semibold text-[var(--fy-muted)]">
            Pending Balance Due
          </div>
          <div className="text-2xl font-extrabold text-[var(--fy-ink)]">
            <CountUp value={metrics.balanceInr} format={formatInr} />
          </div>
          <div className="text-[11px] text-[var(--fy-muted)]">
            Receivable prior to departure
          </div>
        </Card>
      </div>

      <Seg
        value={statusFilter}
        onChange={setStatusFilter}
        layoutId="bookings-filter-seg"
        className="max-w-full overflow-x-auto fy-noscroll"
        options={[
          { value: "ALL", label: "All", count: bookings.length },
          {
            value: "CONFIRMED",
            label: "Confirmed",
            count: bookings.filter((b) => b.bookingStatus === "CONFIRMED").length,
          },
          {
            value: "IN_PROGRESS",
            label: "In Progress",
            count: bookings.filter((b) => b.bookingStatus === "IN_PROGRESS")
              .length,
          },
          {
            value: "COMPLETED",
            label: "Completed",
            count: bookings.filter((b) => b.bookingStatus === "COMPLETED").length,
          },
          {
            value: "CANCELLED",
            label: "Cancelled",
            count: bookings.filter((b) => b.bookingStatus === "CANCELLED").length,
          },
        ]}
      />

      {errorMsg && (
        <div className="rounded-2xl border border-[var(--fy-danger-bd)] bg-[var(--fy-danger-bg)] px-4 py-3 text-xs text-[var(--fy-danger-fg)]">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-[var(--fy-line)] bg-[var(--fy-card)] py-16 text-center text-sm text-[var(--fy-muted)]">
          Loading bookings ledger...
        </div>
      ) : filteredBookings.length === 0 ? (
        <Card className="py-14 text-center">
          <PlaneTakeoff
            className="mx-auto h-8 w-8 text-[var(--fy-soft)]"
            strokeWidth={1.75}
          />
          <h3 className="mt-2 text-sm font-bold text-[var(--fy-ink)]">
            No bookings found
          </h3>
          <p className="mt-1 text-xs text-[var(--fy-muted)]">
            Convert any active lead to create a booking record.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filteredBookings.map((bk) => {
            const pct =
              bk.totalAmountInr > 0
                ? Math.min(
                    100,
                    Math.round((bk.paidAmountInr / bk.totalAmountInr) * 100),
                  )
                : 100;
            const balance = Math.max(0, bk.totalAmountInr - bk.paidAmountInr);

            return (
              <Card key={bk.id} className="flex flex-col justify-between gap-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-[var(--fy-panel)] px-2.5 py-0.5 font-mono text-xs font-bold text-[var(--fy-ink)] ring-1 ring-[var(--fy-line)]">
                        {bk.bookingRef}
                      </span>
                      <StatusPill
                        tone={BOOKING_STATUS_META[bk.bookingStatus].tone}
                        dot
                      >
                        {BOOKING_STATUS_META[bk.bookingStatus].label}
                      </StatusPill>
                      <StatusPill
                        tone={PAYMENT_STATUS_META[bk.paymentStatus].tone}
                      >
                        {PAYMENT_STATUS_META[bk.paymentStatus].label}
                      </StatusPill>
                    </div>
                    <h3 className="text-base font-bold text-[var(--fy-ink)]">
                      {bk.package?.title ?? "Custom Tour Package"}
                    </h3>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--fy-muted)]">
                      {bk.lead && (
                        <button
                          type="button"
                          onClick={() => setDrawerLeadId(bk.lead!.id)}
                          className="inline-flex items-center gap-1 font-semibold text-[var(--fy-a)] hover:underline cursor-pointer"
                        >
                          <span>{bk.lead.customerName}</span>
                          <span className="font-mono text-[11px] opacity-80">
                            ({bk.lead.referenceCode})
                          </span>
                          <ExternalLink
                            className="h-3 w-3"
                            strokeWidth={1.75}
                          />
                        </button>
                      )}
                      <span>·</span>
                      <span className="inline-flex items-center gap-1 fy-nums">
                        <Users className="h-3 w-3" strokeWidth={1.75} />
                        {bk.travelersCount} pax
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setEditingBooking(bk)}
                    className="fy-ghost shrink-0 px-3 py-1.5 text-xs"
                  >
                    <Edit3 className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>Update Payment</span>
                  </button>
                </div>

                {/* INR Progress Bar */}
                <div className="rounded-2xl border border-[var(--fy-line)] bg-[var(--fy-panel)] p-3.5">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 font-semibold text-[var(--fy-ink)] fy-nums">
                      <IndianRupee className="h-3.5 w-3.5" strokeWidth={1.75} />
                      Paid {formatInr(bk.paidAmountInr)} of{" "}
                      {formatInr(bk.totalAmountInr)}
                    </span>
                    <span className="font-bold text-[var(--fy-a)] fy-nums">
                      {pct}%
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--fy-track)]">
                    <div
                      className="h-full rounded-full bg-[var(--fy-a)] transition-all duration-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-[var(--fy-muted)] fy-nums">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3 w-3" strokeWidth={1.75} />
                      {formatDate(bk.travelStartDate)} to{" "}
                      {formatDate(bk.travelEndDate)}
                    </span>
                    <span className="font-semibold text-[var(--fy-ink)]">
                      {balance > 0 ? `Due: ${formatInr(balance)}` : "Settled"}
                    </span>
                  </div>
                </div>

                {bk.specialRequests && (
                  <p className="text-xs text-[var(--fy-muted)]">
                    <span className="font-semibold text-[var(--fy-ink)]">
                      Requests:{" "}
                    </span>
                    {bk.specialRequests}
                  </p>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <QuickBookingModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        leads={leads}
        packages={packages}
        onSaved={() => {
          void loadData();
          void refreshBadges();
        }}
      />

      <ModalDialog
        open={Boolean(editingBooking)}
        onClose={() => setEditingBooking(null)}
        title={
          editingBooking
            ? `Update Booking · ${editingBooking.bookingRef}`
            : "Update Booking"
        }
        subtitle={editingBooking?.lead?.customerName}
      >
        {editingBooking && (
          <EditBookingBody
            key={editingBooking.id}
            booking={editingBooking}
            onClose={() => setEditingBooking(null)}
            onSaved={(updated) => {
              setBookings((prev) =>
                prev.map((item) => (item.id === updated.id ? updated : item)),
              );
              void refreshBadges();
            }}
          />
        )}
      </ModalDialog>

      <LeadIntelligenceDrawer
        leadId={drawerLeadId}
        onClose={() => setDrawerLeadId(null)}
        packages={packages}
        onLeadChanged={() => {
          void loadData();
          void refreshBadges();
        }}
      />
    </div>
  );
}

function EditBookingBody({
  booking,
  onClose,
  onSaved,
}: {
  booking: BookingRecord;
  onClose: () => void;
  onSaved: (updated: BookingRecord) => void;
}) {
  const [totalAmountInr, setTotalAmountInr] = useState(
    String(booking.totalAmountInr),
  );
  const [paidAmountInr, setPaidAmountInr] = useState(
    String(booking.paidAmountInr),
  );
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatusType>(
    booking.paymentStatus,
  );
  const [bookingStatus, setBookingStatus] = useState<BookingStatusType>(
    booking.bookingStatus,
  );
  const [specialRequests, setSpecialRequests] = useState(
    booking.specialRequests ?? "",
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const total = Math.max(0, Number.parseInt(totalAmountInr, 10) || 0);
    const paid = Math.max(0, Number.parseInt(paidAmountInr, 10) || 0);
    if (paid > total) {
      setErrorMsg("Paid amount cannot exceed total booking amount.");
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<unknown>(`/api/bookings/${booking.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          totalAmountInr: total,
          paidAmountInr: paid,
          paymentStatus,
          bookingStatus,
          specialRequests: specialRequests.trim() || null,
        }),
      });
      const updated = unwrapEntity<BookingRecord>(res, ["booking"]);
      broadcastLocalSync({
        entity: "BOOKING",
        action: "UPDATED",
        entityId: updated.id,
        title: `Booking ${updated.bookingRef} payment updated`,
        detail: `${formatInr(updated.paidAmountInr)} / ${formatInr(updated.totalAmountInr)}`,
      });
      onSaved(updated);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError
          ? err.message
          : "Unable to update booking.",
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

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--fy-ink-2)]">
            Total Package Value (INR)
          </label>
          <input
            type="number"
            min={0}
            required
            value={totalAmountInr}
            onChange={(e) => setTotalAmountInr(e.target.value)}
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--fy-ink-2)]">
            Paid Amount (INR)
          </label>
          <input
            type="number"
            min={0}
            required
            value={paidAmountInr}
            onChange={(e) => setPaidAmountInr(e.target.value)}
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--fy-ink-2)]">
            Payment Status
          </label>
          <select
            value={paymentStatus}
            onChange={(e) =>
              setPaymentStatus(e.target.value as PaymentStatusType)
            }
            className={INPUT_CLASS}
          >
            <option value="PENDING">Pending</option>
            <option value="PARTIAL">Partial</option>
            <option value="PAID">Paid</option>
            <option value="REFUNDED">Refunded</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--fy-ink-2)]">
            Booking Status
          </label>
          <select
            value={bookingStatus}
            onChange={(e) =>
              setBookingStatus(e.target.value as BookingStatusType)
            }
            className={INPUT_CLASS}
          >
            <option value="CONFIRMED">Confirmed</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-[var(--fy-ink-2)]">
          Special Requests
        </label>
        <textarea
          rows={2}
          value={specialRequests}
          onChange={(e) => setSpecialRequests(e.target.value)}
          className={INPUT_CLASS}
        />
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-[var(--fy-line)] pt-3">
        <button
          type="button"
          onClick={() => {
            setPaidAmountInr(totalAmountInr);
            setPaymentStatus("PAID");
          }}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--fy-a)] hover:underline cursor-pointer"
        >
          <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} />
          <span>Mark Full INR Paid</span>
        </button>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="fy-ghost px-4 py-2 text-xs"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="fy-primary px-5 py-2 text-xs"
          >
            {submitting && (
              <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.75} />
            )}
            <span>Save Changes</span>
          </button>
        </div>
      </div>
    </form>
  );
}

"use client";

import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { ModalDialog, Switch } from "@/components/ui/fernly-primitives";
import { broadcastLocalSync } from "@/hooks/useRealtimeSync";
import { DEFAULT_VISA_CHECKLIST, formatInr } from "@/lib/utils";
import type {
  BookingStatusType,
  InquiryTypeVal,
  LeadSourceType,
  LeadStatusType,
  VisaStatusType,
  VisaTypeVal,
} from "@/types/crm";
import {
  ApiClientError,
  INQUIRY_TYPE_LABELS,
  LEAD_SOURCE_LABELS,
  LEAD_STATUS_META,
  LEAD_STATUS_ORDER,
  VISA_STATUS_META,
  VISA_STATUS_ORDER,
  VISA_TYPE_LABELS,
  apiFetch,
  toDateInputValue,
  unwrapEntity,
  unwrapList,
  type BookingRecord,
  type LeadRecord,
  type TeamUserRecord,
  type TourPackageRecord,
  type VisaRecord,
} from "./crm-format";

const INPUT_CLASS =
  "w-full rounded-xl border border-[var(--fy-line)] bg-[var(--fy-panel)] px-3 py-2 text-sm text-[var(--fy-ink)] placeholder:text-[var(--fy-soft)] focus:border-[var(--fy-a)] focus:bg-[var(--fy-card)] focus:outline-none";

const LABEL_CLASS =
  "mb-1 block text-xs font-semibold tracking-tight text-[var(--fy-ink-2)]";

function addDaysToInput(startDateStr: string, daysToAdd: number): string {
  if (!startDateStr) return "";
  const base = new Date(`${startDateStr}T00:00:00`);
  if (Number.isNaN(base.getTime())) return "";
  const next = new Date(base.getTime() + daysToAdd * 24 * 60 * 60 * 1000);
  return toDateInputValue(next);
}

/* -------------------------------------------------------------------------- */
/* Lead Create / Edit Modal                                                   */
/* -------------------------------------------------------------------------- */

export interface LeadFormModalProps {
  open: boolean;
  onClose: () => void;
  initialLead?: LeadRecord | null;
  packages?: TourPackageRecord[];
  teamUsers?: TeamUserRecord[];
  onSaved?: (lead: LeadRecord) => void;
}

export function LeadFormModal({
  open,
  onClose,
  initialLead,
  packages,
  teamUsers,
  onSaved,
}: LeadFormModalProps) {
  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      maxWidth="lg"
      title={
        initialLead
          ? `Edit Lead · ${initialLead.referenceCode}`
          : "New Travel & Visa Lead"
      }
      subtitle={
        initialLead
          ? "Update customer profile, pipeline stage, and package preferences"
          : "Capture an incoming WhatsApp, referral, walk-in, or B2B agent enquiry"
      }
    >
      <LeadFormBody
        key={initialLead?.id ?? "new-lead"}
        onClose={onClose}
        initialLead={initialLead}
        providedPackages={packages}
        providedUsers={teamUsers}
        onSaved={onSaved}
      />
    </ModalDialog>
  );
}

function LeadFormBody({
  onClose,
  initialLead,
  providedPackages,
  providedUsers,
  onSaved,
}: {
  onClose: () => void;
  initialLead?: LeadRecord | null;
  providedPackages?: TourPackageRecord[];
  providedUsers?: TeamUserRecord[];
  onSaved?: (lead: LeadRecord) => void;
}) {
  const [packages, setPackages] = useState<TourPackageRecord[]>(
    providedPackages ?? [],
  );
  const [teamUsers, setTeamUsers] = useState<TeamUserRecord[]>(
    providedUsers ?? [],
  );

  const [customerName, setCustomerName] = useState(
    initialLead?.customerName ?? "",
  );
  const [phone, setPhone] = useState(initialLead?.phone ?? "");
  const [whatsappNumber, setWhatsappNumber] = useState(
    initialLead?.whatsappNumber ?? "",
  );
  const [email, setEmail] = useState(initialLead?.email ?? "");
  const [source, setSource] = useState<LeadSourceType>(
    initialLead?.source ?? "WHATSAPP",
  );
  const [inquiryType, setInquiryType] = useState<InquiryTypeVal>(
    initialLead?.inquiryType ?? "TOUR_PACKAGE",
  );
  const [destinationInterest, setDestinationInterest] = useState(
    initialLead?.destinationInterest ?? "",
  );
  const [travelDate, setTravelDate] = useState(
    toDateInputValue(initialLead?.travelDate),
  );
  const [travelersCount, setTravelersCount] = useState(
    String(initialLead?.travelersCount ?? 2),
  );
  const [budgetInr, setBudgetInr] = useState(
    initialLead?.budgetInr !== null && initialLead?.budgetInr !== undefined
      ? String(initialLead.budgetInr)
      : "",
  );
  const [status, setStatus] = useState<LeadStatusType>(
    initialLead?.status ?? "NEW_ENQUIRY",
  );
  const [packageId, setPackageId] = useState(initialLead?.packageId ?? "");
  const [assignedToId, setAssignedToId] = useState(
    initialLead?.assignedToId ?? "",
  );
  const [notes, setNotes] = useState(initialLead?.notes ?? "");

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!providedPackages) {
      apiFetch<unknown>("/api/packages?activeOnly=true")
        .then((res) => {
          if (active) {
            setPackages(unwrapList<TourPackageRecord>(res, ["packages"]));
          }
        })
        .catch(() => {});
    }
    if (!providedUsers) {
      apiFetch<unknown>("/api/admin/users")
        .then((res) => {
          if (active) {
            setTeamUsers(unwrapList<TeamUserRecord>(res, ["users"]));
          }
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [providedPackages, providedUsers]);

  const handlePackageChange = (nextId: string) => {
    setPackageId(nextId);
    const chosen = packages.find((p) => p.id === nextId);
    if (chosen) {
      if (!destinationInterest.trim()) {
        setDestinationInterest(`${chosen.destination}, ${chosen.country}`);
      }
      if (!initialLead) {
        setInquiryType(
          chosen.visaRequired ? "VISA_AND_PACKAGE" : "TOUR_PACKAGE",
        );
      }
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);

    try {
      const payload = {
        customerName: customerName.trim(),
        phone: phone.trim(),
        whatsappNumber: whatsappNumber.trim() || null,
        email: email.trim() || null,
        source,
        inquiryType,
        destinationInterest: destinationInterest.trim(),
        travelDate: travelDate || null,
        travelersCount: Math.max(1, Number.parseInt(travelersCount, 10) || 1),
        budgetInr:
          budgetInr.trim() !== ""
            ? Math.max(0, Number.parseInt(budgetInr, 10) || 0)
            : null,
        status,
        packageId: packageId || null,
        assignedToId: assignedToId || null,
        notes: notes.trim() || null,
      };

      const res = initialLead
        ? await apiFetch<unknown>(`/api/leads/${initialLead.id}`, {
            method: "PATCH",
            body: JSON.stringify(payload),
          })
        : await apiFetch<unknown>("/api/leads", {
            method: "POST",
            body: JSON.stringify(payload),
          });

      const saved = unwrapEntity<LeadRecord>(res, ["lead"]);
      broadcastLocalSync({
        entity: "LEAD",
        action: initialLead ? "UPDATED" : "CREATED",
        entityId: saved.id,
        title: initialLead
          ? `Lead ${saved.referenceCode} updated`
          : `New lead ${saved.referenceCode} added`,
        detail: `${saved.customerName} · ${saved.destinationInterest}`,
      });
      onSaved?.(saved);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError
          ? err.message
          : "Unable to save lead. Please verify fields.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      {errorMsg && (
        <div className="flex items-start gap-2 rounded-xl border border-[var(--fy-danger-bd)] bg-[var(--fy-danger-bg)] px-3 py-2.5 text-xs text-[var(--fy-danger-fg)]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <div>
          <label className={LABEL_CLASS} htmlFor="lead-name">
            Customer Name *
          </label>
          <input
            id="lead-name"
            required
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="e.g., Ananya Verma"
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label className={LABEL_CLASS} htmlFor="lead-phone">
            Phone Number *
          </label>
          <input
            id="lead-phone"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98110 24510"
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label className={LABEL_CLASS} htmlFor="lead-wa">
            WhatsApp Number
          </label>
          <input
            id="lead-wa"
            value={whatsappNumber}
            onChange={(e) => setWhatsappNumber(e.target.value)}
            placeholder="Same as phone if blank"
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label className={LABEL_CLASS} htmlFor="lead-email">
            Email Address
          </label>
          <input
            id="lead-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="traveler@example.in"
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label className={LABEL_CLASS} htmlFor="lead-source">
            Lead Source
          </label>
          <select
            id="lead-source"
            value={source}
            onChange={(e) => setSource(e.target.value as LeadSourceType)}
            className={INPUT_CLASS}
          >
            {(Object.keys(LEAD_SOURCE_LABELS) as LeadSourceType[]).map(
              (key) => (
                <option key={key} value={key}>
                  {LEAD_SOURCE_LABELS[key]}
                </option>
              ),
            )}
          </select>
        </div>

        <div>
          <label className={LABEL_CLASS} htmlFor="lead-inquiry">
            Inquiry Type
          </label>
          <select
            id="lead-inquiry"
            value={inquiryType}
            onChange={(e) => setInquiryType(e.target.value as InquiryTypeVal)}
            className={INPUT_CLASS}
          >
            {(Object.keys(INQUIRY_TYPE_LABELS) as InquiryTypeVal[]).map(
              (key) => (
                <option key={key} value={key}>
                  {INQUIRY_TYPE_LABELS[key]}
                </option>
              ),
            )}
          </select>
        </div>

        <div>
          <label className={LABEL_CLASS} htmlFor="lead-dest">
            Destination / Visa Country *
          </label>
          <input
            id="lead-dest"
            required
            value={destinationInterest}
            onChange={(e) => setDestinationInterest(e.target.value)}
            placeholder="e.g., Dubai, UAE or Kashmir"
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label className={LABEL_CLASS} htmlFor="lead-pkg">
            Linked Tour Package
          </label>
          <select
            id="lead-pkg"
            value={packageId}
            onChange={(e) => handlePackageChange(e.target.value)}
            className={INPUT_CLASS}
          >
            <option value="">No specific package yet</option>
            {packages.map((pkg) => (
              <option key={pkg.id} value={pkg.id}>
                {pkg.title} ({formatInr(pkg.basePriceInr)})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className={LABEL_CLASS} htmlFor="lead-date">
            Preferred Travel Date
          </label>
          <input
            id="lead-date"
            type="date"
            value={travelDate}
            onChange={(e) => setTravelDate(e.target.value)}
            className={INPUT_CLASS}
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className={LABEL_CLASS} htmlFor="lead-pax">
              Travelers
            </label>
            <input
              id="lead-pax"
              type="number"
              min={1}
              max={100}
              value={travelersCount}
              onChange={(e) => setTravelersCount(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className={LABEL_CLASS} htmlFor="lead-budget">
              Budget (INR)
            </label>
            <input
              id="lead-budget"
              type="number"
              min={0}
              value={budgetInr}
              onChange={(e) => setBudgetInr(e.target.value)}
              placeholder="85000"
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div>
          <label className={LABEL_CLASS} htmlFor="lead-status">
            Pipeline Stage
          </label>
          <select
            id="lead-status"
            value={status}
            onChange={(e) => setStatus(e.target.value as LeadStatusType)}
            className={INPUT_CLASS}
          >
            {LEAD_STATUS_ORDER.map((st) => (
              <option key={st} value={st}>
                {LEAD_STATUS_META[st].label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className={LABEL_CLASS} htmlFor="lead-owner">
            Assigned Advisor
          </label>
          <select
            id="lead-owner"
            value={assignedToId}
            onChange={(e) => setAssignedToId(e.target.value)}
            className={INPUT_CLASS}
          >
            <option value="">Unassigned</option>
            {teamUsers
              .filter((u) => u.isActive)
              .map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
          </select>
        </div>
      </div>

      <div>
        <label className={LABEL_CLASS} htmlFor="lead-notes">
          Concierge Notes &amp; Special Preferences
        </label>
        <textarea
          id="lead-notes"
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Flight city, passport validity notes, hotel tier, meal requests..."
          className={INPUT_CLASS}
        />
      </div>

      <div className="flex items-center justify-end gap-2.5 border-t border-[var(--fy-line)] pt-3">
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
          <span>{initialLead ? "Save Lead Changes" : "Create Lead"}</span>
        </button>
      </div>
    </form>
  );
}

/* -------------------------------------------------------------------------- */
/* Quick Visa Application Modal                                               */
/* -------------------------------------------------------------------------- */

export interface QuickVisaModalProps {
  open: boolean;
  onClose: () => void;
  defaultLeadId?: string;
  defaultCountry?: string;
  defaultTravelDate?: string | null;
  leads?: LeadRecord[];
  teamUsers?: TeamUserRecord[];
  onSaved?: (visa: VisaRecord) => void;
}

export function QuickVisaModal({
  open,
  onClose,
  defaultLeadId,
  defaultCountry,
  defaultTravelDate,
  leads,
  teamUsers,
  onSaved,
}: QuickVisaModalProps) {
  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      maxWidth="lg"
      title="New Visa Application File"
      subtitle="Configure ChaloGhoomne SLA, OTB clearance, advance fee status, and 48h pre-travel cutoff"
    >
      <QuickVisaFormBody
        key={`${defaultLeadId ?? "any"}-${defaultCountry ?? "uae"}`}
        onClose={onClose}
        defaultLeadId={defaultLeadId}
        defaultCountry={defaultCountry}
        defaultTravelDate={defaultTravelDate}
        providedLeads={leads}
        providedUsers={teamUsers}
        onSaved={onSaved}
      />
    </ModalDialog>
  );
}

function QuickVisaFormBody({
  onClose,
  defaultLeadId,
  defaultCountry,
  defaultTravelDate,
  providedLeads,
  providedUsers,
  onSaved,
}: {
  onClose: () => void;
  defaultLeadId?: string;
  defaultCountry?: string;
  defaultTravelDate?: string | null;
  providedLeads?: LeadRecord[];
  providedUsers?: TeamUserRecord[];
  onSaved?: (visa: VisaRecord) => void;
}) {
  const [leads, setLeads] = useState<LeadRecord[]>(providedLeads ?? []);
  const [teamUsers, setTeamUsers] = useState<TeamUserRecord[]>(
    providedUsers ?? [],
  );

  const initialCountry =
    defaultCountry && defaultCountry.trim().length > 1
      ? defaultCountry
      : "United Arab Emirates (Dubai)";
  const isDubaiDefault = /dubai|uae|emirates/i.test(initialCountry);

  const [leadId, setLeadId] = useState(defaultLeadId ?? "");
  const [country, setCountry] = useState(initialCountry);
  const [visaType, setVisaType] = useState<VisaTypeVal>(
    isDubaiDefault ? "E_VISA" : "TOURIST",
  );
  const [processingSlaDays, setProcessingSlaDays] = useState(
    isDubaiDefault ? "4" : "7",
  );
  const [status, setStatus] = useState<VisaStatusType>("DOCUMENTS_PENDING");
  const [feeAmountInr, setFeeAmountInr] = useState(
    isDubaiDefault ? "7500" : "9500",
  );
  const [feePaidInAdvance, setFeePaidInAdvance] = useState(false);
  const [otbRequired, setOtbRequired] = useState(isDubaiDefault);
  const [otbCleared, setOtbCleared] = useState(false);
  const [travelDate, setTravelDate] = useState(
    toDateInputValue(defaultTravelDate),
  );
  const [submissionDate, setSubmissionDate] = useState("");
  const [handledById, setHandledById] = useState("");
  const [embassyRemarks, setEmbassyRemarks] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!providedLeads) {
      apiFetch<unknown>("/api/leads")
        .then((res) => {
          if (active) {
            const list = unwrapList<LeadRecord>(res, ["leads"]);
            setLeads(list);
            if (!defaultLeadId && list[0]) {
              setLeadId(list[0].id);
              if (list[0].travelDate && !defaultTravelDate) {
                setTravelDate(toDateInputValue(list[0].travelDate));
              }
            }
          }
        })
        .catch(() => {});
    }
    if (!providedUsers) {
      apiFetch<unknown>("/api/admin/users")
        .then((res) => {
          if (active) {
            setTeamUsers(unwrapList<TeamUserRecord>(res, ["users"]));
          }
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [providedLeads, providedUsers, defaultLeadId, defaultTravelDate]);

  const handleCountryChange = (nextCountry: string) => {
    setCountry(nextCountry);
    if (/dubai|uae|emirates/i.test(nextCountry)) {
      setProcessingSlaDays("4");
      setOtbRequired(true);
    }
  };

  const handleLeadSelect = (nextLeadId: string) => {
    setLeadId(nextLeadId);
    const chosen = leads.find((l) => l.id === nextLeadId);
    if (chosen?.travelDate) {
      setTravelDate(toDateInputValue(chosen.travelDate));
    }
    if (chosen?.destinationInterest) {
      handleCountryChange(chosen.destinationInterest);
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!leadId) {
      setErrorMsg("Please select a lead for this visa application.");
      return;
    }
    setErrorMsg(null);
    setSubmitting(true);

    try {
      const res = await apiFetch<unknown>("/api/visas", {
        method: "POST",
        body: JSON.stringify({
          leadId,
          handledById: handledById || null,
          country: country.trim(),
          visaType,
          processingSlaDays: Math.max(
            0,
            Number.parseInt(processingSlaDays, 10) || 4,
          ),
          status,
          documentChecklist: DEFAULT_VISA_CHECKLIST,
          feeAmountInr: Math.max(0, Number.parseInt(feeAmountInr, 10) || 0),
          feePaidInAdvance,
          otbRequired,
          otbCleared: otbRequired ? otbCleared : false,
          travelDate: travelDate || null,
          submissionDate: submissionDate || null,
          embassyRemarks: embassyRemarks.trim() || null,
        }),
      });

      const saved = unwrapEntity<VisaRecord>(res, ["visa"]);
      broadcastLocalSync({
        entity: "VISA",
        action: "CREATED",
        entityId: saved.id,
        title: `Visa file ${saved.applicationRef} opened`,
        detail: `${saved.country} · SLA ${saved.processingSlaDays}d`,
      });
      onSaved?.(saved);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError
          ? err.message
          : "Unable to create visa application.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      {errorMsg && (
        <div className="flex items-start gap-2 rounded-xl border border-[var(--fy-danger-bd)] bg-[var(--fy-danger-bg)] px-3 py-2.5 text-xs text-[var(--fy-danger-fg)]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className={LABEL_CLASS} htmlFor="visa-lead">
            Applicant Lead *
          </label>
          <select
            id="visa-lead"
            required
            disabled={Boolean(defaultLeadId)}
            value={leadId}
            onChange={(e) => handleLeadSelect(e.target.value)}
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

        <div>
          <label className={LABEL_CLASS} htmlFor="visa-country">
            Destination Country *
          </label>
          <input
            id="visa-country"
            required
            value={country}
            onChange={(e) => handleCountryChange(e.target.value)}
            placeholder="United Arab Emirates (Dubai)"
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label className={LABEL_CLASS} htmlFor="visa-type">
            Visa Type
          </label>
          <select
            id="visa-type"
            value={visaType}
            onChange={(e) => setVisaType(e.target.value as VisaTypeVal)}
            className={INPUT_CLASS}
          >
            {(Object.keys(VISA_TYPE_LABELS) as VisaTypeVal[]).map((t) => (
              <option key={t} value={t}>
                {VISA_TYPE_LABELS[t]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className={LABEL_CLASS} htmlFor="visa-sla">
            Processing SLA (Working Days)
          </label>
          <input
            id="visa-sla"
            type="number"
            min={0}
            max={180}
            value={processingSlaDays}
            onChange={(e) => setProcessingSlaDays(e.target.value)}
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label className={LABEL_CLASS} htmlFor="visa-fee">
            Visa Fee (INR)
          </label>
          <input
            id="visa-fee"
            type="number"
            min={0}
            value={feeAmountInr}
            onChange={(e) => setFeeAmountInr(e.target.value)}
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label className={LABEL_CLASS} htmlFor="visa-travel">
            Departure / Travel Date
          </label>
          <input
            id="visa-travel"
            type="date"
            value={travelDate}
            onChange={(e) => setTravelDate(e.target.value)}
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label className={LABEL_CLASS} htmlFor="visa-submission">
            Embassy Submission Date
          </label>
          <input
            id="visa-submission"
            type="date"
            value={submissionDate}
            onChange={(e) => setSubmissionDate(e.target.value)}
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label className={LABEL_CLASS} htmlFor="visa-status">
            Initial Status
          </label>
          <select
            id="visa-status"
            value={status}
            onChange={(e) => setStatus(e.target.value as VisaStatusType)}
            className={INPUT_CLASS}
          >
            {VISA_STATUS_ORDER.map((s) => (
              <option key={s} value={s}>
                {VISA_STATUS_META[s].label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className={LABEL_CLASS} htmlFor="visa-handler">
            Assigned Visa Executive
          </label>
          <select
            id="visa-handler"
            value={handledById}
            onChange={(e) => setHandledById(e.target.value)}
            className={INPUT_CLASS}
          >
            <option value="">Unassigned</option>
            {teamUsers
              .filter((u) => u.isActive)
              .map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[var(--fy-line)] bg-[var(--fy-panel)] p-3.5 sm:grid-cols-3">
        <Switch
          size="sm"
          checked={feePaidInAdvance}
          onCheckedChange={setFeePaidInAdvance}
          label="Advance Fee Paid"
          description="Required prior to filing"
        />
        <Switch
          size="sm"
          checked={otbRequired}
          onCheckedChange={(v) => {
            setOtbRequired(v);
            if (!v) setOtbCleared(false);
          }}
          label="OTB Required"
          description="Excluded unless cleared"
        />
        <Switch
          size="sm"
          disabled={!otbRequired}
          checked={otbCleared}
          onCheckedChange={setOtbCleared}
          label="OTB Cleared"
          description="Airline PNR updated"
        />
      </div>

      <div>
        <label className={LABEL_CLASS} htmlFor="visa-remarks">
          Embassy / Compliance Remarks
        </label>
        <textarea
          id="visa-remarks"
          rows={2}
          value={embassyRemarks}
          onChange={(e) => setEmbassyRemarks(e.target.value)}
          placeholder="Passport scan notes, OTB airline details, or correction instructions..."
          className={INPUT_CLASS}
        />
      </div>

      <div className="flex items-center justify-end gap-2.5 border-t border-[var(--fy-line)] pt-3">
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
          <span>Open Visa File</span>
        </button>
      </div>
    </form>
  );
}

/* -------------------------------------------------------------------------- */
/* Quick Convert Lead -> Confirmed Booking Modal                              */
/* -------------------------------------------------------------------------- */

export interface QuickBookingModalProps {
  open: boolean;
  onClose: () => void;
  defaultLeadId?: string;
  defaultPackageId?: string;
  defaultTravelersCount?: number;
  defaultTravelStartDate?: string | null;
  leads?: LeadRecord[];
  packages?: TourPackageRecord[];
  onSaved?: (booking: BookingRecord) => void;
}

export function QuickBookingModal({
  open,
  onClose,
  defaultLeadId,
  defaultPackageId,
  defaultTravelersCount,
  defaultTravelStartDate,
  leads,
  packages,
  onSaved,
}: QuickBookingModalProps) {
  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      maxWidth="lg"
      title="Confirm Package Booking"
      subtitle="Creating a booking records INR collection and automatically moves the Lead stage to Booked"
    >
      <QuickBookingFormBody
        key={`${defaultLeadId ?? "any"}-${defaultPackageId ?? "pkg"}`}
        onClose={onClose}
        defaultLeadId={defaultLeadId}
        defaultPackageId={defaultPackageId}
        defaultTravelersCount={defaultTravelersCount}
        defaultTravelStartDate={defaultTravelStartDate}
        providedLeads={leads}
        providedPackages={packages}
        onSaved={onSaved}
      />
    </ModalDialog>
  );
}

function QuickBookingFormBody({
  onClose,
  defaultLeadId,
  defaultPackageId,
  defaultTravelersCount,
  defaultTravelStartDate,
  providedLeads,
  providedPackages,
  onSaved,
}: {
  onClose: () => void;
  defaultLeadId?: string;
  defaultPackageId?: string;
  defaultTravelersCount?: number;
  defaultTravelStartDate?: string | null;
  providedLeads?: LeadRecord[];
  providedPackages?: TourPackageRecord[];
  onSaved?: (booking: BookingRecord) => void;
}) {
  const [leads, setLeads] = useState<LeadRecord[]>(providedLeads ?? []);
  const [packages, setPackages] = useState<TourPackageRecord[]>(
    providedPackages ?? [],
  );

  const [fallbackStart] = useState(
    () =>
      toDateInputValue(defaultTravelStartDate) ||
      toDateInputValue(new Date(Date.now() + 14 * 86_400_000)),
  );

  const [leadId, setLeadId] = useState(defaultLeadId ?? "");
  const [packageId, setPackageId] = useState(defaultPackageId ?? "");
  const [travelersCount, setTravelersCount] = useState(
    String(defaultTravelersCount ?? 2),
  );
  const [travelStartDate, setTravelStartDate] = useState(fallbackStart);
  const [travelEndDate, setTravelEndDate] = useState(
    addDaysToInput(fallbackStart, 4),
  );
  const [totalAmountInr, setTotalAmountInr] = useState("109998");
  const [paidAmountInr, setPaidAmountInr] = useState("50000");
  const [bookingStatus, setBookingStatus] =
    useState<BookingStatusType>("CONFIRMED");
  const [specialRequests, setSpecialRequests] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!providedLeads) {
      apiFetch<unknown>("/api/leads")
        .then((res) => {
          if (active) {
            const list = unwrapList<LeadRecord>(res, ["leads"]);
            setLeads(list);
            if (!defaultLeadId && list[0]) {
              setLeadId(list[0].id);
            }
          }
        })
        .catch(() => {});
    }
    if (!providedPackages) {
      apiFetch<unknown>("/api/packages?activeOnly=true")
        .then((res) => {
          if (active) {
            const list = unwrapList<TourPackageRecord>(res, ["packages"]);
            setPackages(list);
            const matched =
              list.find((p) => p.id === defaultPackageId) ?? list[0];
            if (matched) {
              setPackageId((prev) => prev || matched.id);
              const pax = defaultTravelersCount ?? 2;
              setTotalAmountInr(String(matched.basePriceInr * pax));
              setTravelEndDate(
                addDaysToInput(fallbackStart, matched.durationNights || 4),
              );
            }
          }
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [
    providedLeads,
    providedPackages,
    defaultLeadId,
    defaultPackageId,
    defaultTravelersCount,
    fallbackStart,
  ]);

  const recalcFromPackage = (
    nextPkgId: string,
    nextPax: string,
    nextStart: string,
  ) => {
    const pkg = packages.find((p) => p.id === nextPkgId);
    if (!pkg) return;
    const pax = Math.max(1, Number.parseInt(nextPax, 10) || 1);
    setTotalAmountInr(String(pkg.basePriceInr * pax));
    if (nextStart) {
      setTravelEndDate(addDaysToInput(nextStart, pkg.durationNights || 4));
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!leadId || !packageId) {
      setErrorMsg("Please select both a customer lead and a tour package.");
      return;
    }
    const total = Math.max(0, Number.parseInt(totalAmountInr, 10) || 0);
    const paid = Math.max(0, Number.parseInt(paidAmountInr, 10) || 0);
    if (paid > total) {
      setErrorMsg("Paid INR amount cannot exceed total booking amount.");
      return;
    }

    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<unknown>("/api/bookings", {
        method: "POST",
        body: JSON.stringify({
          leadId,
          packageId,
          travelStartDate,
          travelEndDate,
          travelersCount: Math.max(1, Number.parseInt(travelersCount, 10) || 1),
          totalAmountInr: total,
          paidAmountInr: paid,
          bookingStatus,
          specialRequests: specialRequests.trim() || null,
        }),
      });
      const saved = unwrapEntity<BookingRecord>(res, ["booking"]);
      broadcastLocalSync({
        entity: "BOOKING",
        action: "CREATED",
        entityId: saved.id,
        title: `Booking ${saved.bookingRef} confirmed`,
        detail: `${formatInr(saved.totalAmountInr)} (${formatInr(saved.paidAmountInr)} collected)`,
      });
      onSaved?.(saved);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError
          ? err.message
          : "Unable to create booking.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      {errorMsg && (
        <div className="flex items-start gap-2 rounded-xl border border-[var(--fy-danger-bd)] bg-[var(--fy-danger-bg)] px-3 py-2.5 text-xs text-[var(--fy-danger-fg)]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className={LABEL_CLASS} htmlFor="bk-lead">
            Customer Lead *
          </label>
          <select
            id="bk-lead"
            required
            disabled={Boolean(defaultLeadId)}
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

        <div className="sm:col-span-2">
          <label className={LABEL_CLASS} htmlFor="bk-pkg">
            Tour Package *
          </label>
          <select
            id="bk-pkg"
            required
            value={packageId}
            onChange={(e) => {
              setPackageId(e.target.value);
              recalcFromPackage(
                e.target.value,
                travelersCount,
                travelStartDate,
              );
            }}
            className={INPUT_CLASS}
          >
            <option value="">Select package...</option>
            {packages.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title} ({p.durationDays}D/{p.durationNights}N ·{" "}
                {formatInr(p.basePriceInr)} pp)
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className={LABEL_CLASS} htmlFor="bk-start">
            Departure Date *
          </label>
          <input
            id="bk-start"
            type="date"
            required
            value={travelStartDate}
            onChange={(e) => {
              setTravelStartDate(e.target.value);
              recalcFromPackage(packageId, travelersCount, e.target.value);
            }}
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label className={LABEL_CLASS} htmlFor="bk-end">
            Return Date *
          </label>
          <input
            id="bk-end"
            type="date"
            required
            value={travelEndDate}
            onChange={(e) => setTravelEndDate(e.target.value)}
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label className={LABEL_CLASS} htmlFor="bk-pax">
            Travelers Count
          </label>
          <input
            id="bk-pax"
            type="number"
            min={1}
            max={100}
            required
            value={travelersCount}
            onChange={(e) => {
              setTravelersCount(e.target.value);
              recalcFromPackage(packageId, e.target.value, travelStartDate);
            }}
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label className={LABEL_CLASS} htmlFor="bk-status">
            Booking Status
          </label>
          <select
            id="bk-status"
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

        <div>
          <label className={LABEL_CLASS} htmlFor="bk-total">
            Total Package Value (INR) *
          </label>
          <input
            id="bk-total"
            type="number"
            min={0}
            required
            value={totalAmountInr}
            onChange={(e) => setTotalAmountInr(e.target.value)}
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label className={LABEL_CLASS} htmlFor="bk-paid">
            Advance Paid Now (INR)
          </label>
          <input
            id="bk-paid"
            type="number"
            min={0}
            required
            value={paidAmountInr}
            onChange={(e) => setPaidAmountInr(e.target.value)}
            className={INPUT_CLASS}
          />
        </div>
      </div>

      <div>
        <label className={LABEL_CLASS} htmlFor="bk-requests">
          Special Requests / Operational Notes
        </label>
        <textarea
          id="bk-requests"
          rows={2}
          value={specialRequests}
          onChange={(e) => setSpecialRequests(e.target.value)}
          placeholder="Room adjacency, Jain meals, wheelchair support, airline preference..."
          className={INPUT_CLASS}
        />
      </div>

      <div className="flex items-center justify-between gap-2.5 border-t border-[var(--fy-line)] pt-3">
        <div className="inline-flex items-center gap-1.5 text-xs text-[var(--fy-muted)]">
          <CheckCircle2 className="h-3.5 w-3.5 text-[var(--fy-a)]" strokeWidth={1.75} />
          <span>Automatically updates Lead to Booked</span>
        </div>
        <div className="flex items-center gap-2">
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
            <span>Confirm Booking</span>
          </button>
        </div>
      </div>
    </form>
  );
}

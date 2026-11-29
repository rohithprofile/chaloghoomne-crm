"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Calendar,
  Check,
  Copy,
  FileCheck2,
  Loader2,
  MessageSquare,
  Phone,
  PlaneTakeoff,
  Send,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import {
  Card,
  Magnetic,
  RiseTitle,
  Seg,
  StatusPill,
} from "@/components/ui/fernly-primitives";
import { broadcastLocalSync } from "@/hooks/useRealtimeSync";
import { buildWhatsAppDeepLink, formatInr } from "@/lib/utils";
import type { InquiryTypeVal } from "@/types/crm";
import { CHALO_OFFICE, type PublicTourPackage } from "./types";

export interface EnquiryBuilderProps {
  packages: PublicTourPackage[];
  inquiryType: InquiryTypeVal;
  onInquiryTypeChange: (value: InquiryTypeVal) => void;
  packageId: string;
  onPackageChange: (packageId: string) => void;
  destinationInterest: string;
  onDestinationInterestChange: (value: string) => void;
}

interface EnquiryConfirmation {
  leadId: string;
  leadRef: string;
  visaRef: string | null;
  customerName: string;
  destinationInterest: string;
  inquiryType: InquiryTypeVal;
  travelersCount: number;
}

interface ApiEnquiryResponse {
  lead?: {
    id?: string;
    referenceCode?: string;
    customerName?: string;
    destinationInterest?: string;
    inquiryType?: InquiryTypeVal;
    travelersCount?: number;
  };
  visa?: {
    id?: string;
    applicationRef?: string;
  } | null;
  event?: {
    id?: number;
    entity?: string;
    action?: string;
    entityId?: string;
    title?: string;
    detail?: string | null;
    actorName?: string;
    createdAt?: string;
  };
  error?: {
    code?: string;
    message?: string;
    details?: Record<string, string[] | undefined>;
  };
}

const INPUT_CLASS =
  "w-full rounded-xl border border-[var(--fy-line)] bg-[var(--fy-panel)] px-3.5 py-2.5 text-sm text-[var(--fy-ink)] placeholder:text-[var(--fy-soft)] transition-colors focus:border-[var(--fy-a)] focus:bg-[var(--fy-card)] focus:outline-none";

const LABEL_CLASS =
  "mb-1.5 block text-xs font-semibold tracking-tight text-[var(--fy-ink-2)]";

export function EnquiryBuilder({
  packages,
  inquiryType,
  onInquiryTypeChange,
  packageId,
  onPackageChange,
  destinationInterest,
  onDestinationInterestChange,
}: EnquiryBuilderProps) {
  const prefersReduced = useReducedMotion();

  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [sameAsPhone, setSameAsPhone] = useState(true);
  const [email, setEmail] = useState("");
  const [travelDate, setTravelDate] = useState("");
  const [travelersCount, setTravelersCount] = useState("2");
  const [budgetInr, setBudgetInr] = useState("");
  const [notes, setNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [confirmation, setConfirmation] = useState<EnquiryConfirmation | null>(
    null,
  );
  const [copiedKey, setCopiedKey] = useState<"lead" | "visa" | null>(null);

  const selectedPackage = packages.find((p) => p.id === packageId) ?? null;

  const handleCopyRef = async (value: string, key: "lead" | "visa") => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((current) => (current === key ? null : current));
      }, 1800);
    } catch {
      // Clipboard unavailable in restricted browser context
    }
  };

  const handleReset = () => {
    setConfirmation(null);
    setErrorMessage(null);
    setFieldErrors({});
    setCustomerName("");
    setPhone("");
    setWhatsappNumber("");
    setEmail("");
    setTravelDate("");
    setTravelersCount("2");
    setBudgetInr("");
    setNotes("");
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setFieldErrors({});

    const nextFieldErrors: Record<string, string> = {};
    if (customerName.trim().length < 2) {
      nextFieldErrors.customerName = "Please enter traveler full name.";
    }
    if (phone.replace(/\D/g, "").length < 7) {
      nextFieldErrors.phone = "Enter a valid phone number (at least 7 digits).";
    }
    if (destinationInterest.trim().length < 2) {
      nextFieldErrors.destinationInterest =
        "Please specify your destination or visa country.";
    }
    const parsedCount = Number.parseInt(travelersCount, 10);
    if (!Number.isFinite(parsedCount) || parsedCount < 1 || parsedCount > 100) {
      nextFieldErrors.travelersCount = "Travelers count must be between 1 and 100.";
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      setErrorMessage("Please review the highlighted fields before submitting.");
      return;
    }

    const effectiveWhatsapp = sameAsPhone
      ? phone.trim()
      : whatsappNumber.trim();

    const payload: Record<string, unknown> = {
      customerName: customerName.trim(),
      phone: phone.trim(),
      inquiryType,
      destinationInterest: destinationInterest.trim(),
      travelersCount: parsedCount,
    };

    if (effectiveWhatsapp) {
      payload.whatsappNumber = effectiveWhatsapp;
    }
    if (email.trim()) {
      payload.email = email.trim();
    }
    if (packageId.trim()) {
      payload.packageId = packageId.trim();
    }
    if (travelDate.trim()) {
      payload.travelDate = travelDate.trim();
    }
    if (budgetInr.trim()) {
      const parsedBudget = Number.parseInt(budgetInr.trim(), 10);
      if (Number.isFinite(parsedBudget) && parsedBudget >= 0) {
        payload.budgetInr = parsedBudget;
      }
    }
    if (notes.trim()) {
      payload.notes = notes.trim();
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/public/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const body = (await res.json().catch(() => ({}))) as ApiEnquiryResponse;

      if (!res.ok) {
        const mappedErrors: Record<string, string> = {};
        if (body.error?.details) {
          for (const [k, messages] of Object.entries(body.error.details)) {
            if (Array.isArray(messages) && messages[0]) {
              mappedErrors[k] = messages[0];
            }
          }
        }
        setFieldErrors(mappedErrors);
        setErrorMessage(
          body.error?.message ??
            (res.status === 429
              ? "Too many enquiry submissions from this device. Please wait a few minutes and try again."
              : "Could not submit your enquiry right now. Please try again."),
        );
        return;
      }

      const createdLeadId = body.lead?.id ?? "new-lead";
      const createdLeadRef = body.lead?.referenceCode ?? "CG-LD-NEW";
      const createdVisaRef = body.visa?.applicationRef ?? null;

      broadcastLocalSync({
        id: typeof body.event?.id === "number" ? body.event.id : undefined,
        entity: "LEAD",
        action: "CREATED",
        entityId: createdLeadId,
        title:
          body.event?.title ??
          `New landing enquiry ${createdLeadRef} from ${customerName.trim()}`,
        detail:
          body.event?.detail ??
          `${destinationInterest.trim()} · ${parsedCount} traveler(s)`,
        actorName: body.event?.actorName ?? "Public Landing Form",
        createdAt: body.event?.createdAt,
      });

      setConfirmation({
        leadId: createdLeadId,
        leadRef: createdLeadRef,
        visaRef: createdVisaRef,
        customerName: body.lead?.customerName ?? customerName.trim(),
        destinationInterest:
          body.lead?.destinationInterest ?? destinationInterest.trim(),
        inquiryType: body.lead?.inquiryType ?? inquiryType,
        travelersCount: body.lead?.travelersCount ?? parsedCount,
      });
    } catch {
      setErrorMessage(
        "Network error while submitting enquiry. Please check your connection and retry.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="enquire"
      className="scroll-mt-20 border-b border-[var(--fy-line)] py-16 sm:py-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          {/* Left Concierge Context Rail */}
          <div className="space-y-5 lg:col-span-5">
            <div className="space-y-2.5">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--fy-a)]">
                <Sparkles className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Live Visa &amp; Tour Enquiry Portal</span>
              </div>
              <RiseTitle
                as="h2"
                className="text-3xl font-extrabold tracking-tight text-[var(--fy-ink)] sm:text-4xl"
              >
                Start Your Request, Synced Instantly
              </RiseTitle>
              <p className="text-sm leading-relaxed text-[var(--fy-muted)] sm:text-base">
                Submitting creates a tracked reference code and routes directly
                into the ChaloGhoomne CRM queue. Requests requesting visas also
                open a pre-verified visa desk checklist automatically.
              </p>
            </div>

            {selectedPackage ? (
              <Card variant="hero" padding="md" className="text-white">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                      <PlaneTakeoff className="h-3 w-3" strokeWidth={1.75} />
                      Selected Package
                    </span>
                    <h3 className="mt-2.5 text-lg font-bold tracking-tight">
                      {selectedPackage.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-white/80">
                      {selectedPackage.destination}, {selectedPackage.country} ·{" "}
                      {selectedPackage.durationDays}D /{" "}
                      {selectedPackage.durationNights}N
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onPackageChange("")}
                    aria-label="Clear selected package"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25 cursor-pointer"
                  >
                    <X className="h-4 w-4" strokeWidth={1.75} />
                  </button>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/15 pt-3 text-xs">
                  <div>
                    <span className="text-white/70">Base Price</span>
                    <div className="text-base font-extrabold fy-nums">
                      {formatInr(selectedPackage.basePriceInr)}{" "}
                      <span className="text-[11px] font-medium text-white/75">
                        / traveler
                      </span>
                    </div>
                  </div>
                  <span className="rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold">
                    {selectedPackage.visaRequired
                      ? `Visa Included · ${selectedPackage.defaultVisaSlaDays}D SLA`
                      : "Domestic · No Visa Needed"}
                  </span>
                </div>
              </Card>
            ) : (
              <Card variant="panel" padding="md" className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--fy-muted)]">
                    What Happens On Submit
                  </span>
                  <StatusPill tone="success" dot>
                    Live Pipeline Active
                  </StatusPill>
                </div>
                <ul className="space-y-3 text-xs text-[var(--fy-ink-2)]">
                  <li className="flex items-start gap-2.5">
                    <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[var(--fy-100)] text-[var(--fy-a)]">
                      <BadgeCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </span>
                    <span>
                      Instant <strong>CG-LD</strong> inquiry reference generated
                      in PostgreSQL and streamed to advisors via SSE.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[var(--fy-100)] text-[var(--fy-a)]">
                      <FileCheck2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </span>
                    <span>
                      Choosing <strong>Visa + Tour Package</strong> or{" "}
                      <strong>Visa Desk Only</strong> opens a linked{" "}
                      <strong>CG-VS</strong> checklist with 48h cutoff tracking.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[var(--fy-100)] text-[var(--fy-a)]">
                      <Phone className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </span>
                    <span>
                      Direct New Delhi desk escalation available via{" "}
                      <strong>{CHALO_OFFICE.phoneDisplay}</strong>.
                    </span>
                  </li>
                </ul>
              </Card>
            )}

            <Card padding="md" className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[var(--fy-ink)]">
                  Testing Real-Time CRM Sync?
                </p>
                <p className="mt-0.5 text-xs text-[var(--fy-muted)]">
                  Open the Admin CRM in another tab and watch this submission
                  appear in under 5ms.
                </p>
              </div>
              <Link
                href="/dashboard/leads"
                className="fy-ghost shrink-0 h-9 px-3.5 text-xs font-semibold"
              >
                <span>Open CRM</span>
                <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
              </Link>
            </Card>
          </div>

          {/* Right Interactive Form / Confirmation Card */}
          <div className="lg:col-span-7">
            <Card padding="lg">
              <AnimatePresence mode="wait">
                {confirmation ? (
                  <motion.div
                    key="enquiry-confirmed"
                    initial={prefersReduced ? false : { opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReduced ? undefined : { opacity: 0, y: -8 }}
                    transition={{ duration: 0.28 }}
                    className="space-y-6"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center gap-3">
                        <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--fy-100)] text-[var(--fy-a)]">
                          <BadgeCheck className="h-6 w-6" strokeWidth={1.75} />
                        </span>
                        <div>
                          <StatusPill tone="success" dot>
                            Synced to Concierge Desk
                          </StatusPill>
                          <h3 className="mt-1 text-xl font-bold tracking-tight text-[var(--fy-ink)]">
                            Thank you, {confirmation.customerName}
                          </h3>
                        </div>
                      </div>
                    </div>

                    <p className="text-sm text-[var(--fy-muted)]">
                      Your request for{" "}
                      <strong className="text-[var(--fy-ink)]">
                        {confirmation.destinationInterest}
                      </strong>{" "}
                      ({confirmation.travelersCount} traveler
                      {confirmation.travelersCount === 1 ? "" : "s"}) is live in
                      our system. Save your reference code below.
                    </p>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="rounded-2xl border border-[var(--fy-line)] bg-[var(--fy-panel)] p-4">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--fy-muted)]">
                          Enquiry Reference ID
                        </div>
                        <div className="mt-1.5 flex items-center justify-between gap-2">
                          <code className="font-mono text-base font-bold text-[var(--fy-ink)]">
                            {confirmation.leadRef}
                          </code>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyRef(confirmation.leadRef, "lead")
                            }
                            className="fy-ghost h-8 px-2.5 text-[11px] font-semibold"
                          >
                            {copiedKey === "lead" ? (
                              <>
                                <Check className="h-3 w-3 text-[var(--fy-a)]" strokeWidth={1.75} />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" strokeWidth={1.75} />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      {confirmation.visaRef && (
                        <div className="rounded-2xl border border-[var(--fy-success-bd)] bg-[var(--fy-success-bg)] p-4">
                          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--fy-success-fg)]">
                            Draft Visa Desk File
                          </div>
                          <div className="mt-1.5 flex items-center justify-between gap-2">
                            <code className="font-mono text-base font-bold text-[var(--fy-success-fg)]">
                              {confirmation.visaRef}
                            </code>
                            <button
                              type="button"
                              onClick={() =>
                                handleCopyRef(confirmation.visaRef!, "visa")
                              }
                              className="fy-ghost h-8 px-2.5 text-[11px] font-semibold"
                            >
                              {copiedKey === "visa" ? (
                                <>
                                  <Check className="h-3 w-3 text-[var(--fy-a)]" strokeWidth={1.75} />
                                  <span>Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3" strokeWidth={1.75} />
                                  <span>Copy</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      <a
                        href={buildWhatsAppDeepLink(
                          CHALO_OFFICE.phoneDisplay,
                          `Hi ChaloGhoomne Concierge, I just submitted enquiry ${confirmation.leadRef}${
                            confirmation.visaRef
                              ? ` (Visa Ref: ${confirmation.visaRef})`
                              : ""
                          } for ${confirmation.destinationInterest}.`,
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="fy-primary h-11 px-5 text-xs sm:text-sm"
                      >
                        <MessageSquare className="h-4 w-4" strokeWidth={1.75} />
                        <span>Share Reference on WhatsApp</span>
                      </a>

                      <Link
                        href="/dashboard/leads"
                        className="fy-ghost h-11 px-4 text-xs font-semibold sm:text-sm"
                      >
                        <span>View in Admin CRM</span>
                        <ArrowUpRight className="h-4 w-4" strokeWidth={1.75} />
                      </Link>

                      <button
                        type="button"
                        onClick={handleReset}
                        className="fy-ghost h-11 px-4 text-xs font-semibold sm:text-sm"
                      >
                        Submit Another Enquiry
                      </button>
                    </div>
                  </motion.div>
                ) : (
                  <motion.form
                    key="enquiry-form"
                    initial={prefersReduced ? false : { opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={prefersReduced ? undefined : { opacity: 0 }}
                    onSubmit={handleSubmit}
                    noValidate
                    className="space-y-5"
                  >
                    <div className="flex flex-col gap-3 border-b border-[var(--fy-line)] pb-4 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <h3 className="text-lg font-bold tracking-tight text-[var(--fy-ink)]">
                          Enquiry Details
                        </h3>
                        <p className="text-xs text-[var(--fy-muted)]">
                          Choose your service track and trip preferences below.
                        </p>
                      </div>
                    </div>

                    <div>
                      <span className={LABEL_CLASS}>Request Type</span>
                      <Seg<InquiryTypeVal>
                        layoutId="landing-enquiry-type"
                        fullWidth
                        value={inquiryType}
                        onChange={onInquiryTypeChange}
                        options={[
                          {
                            value: "VISA_AND_PACKAGE",
                            label: "Visa + Package",
                          },
                          {
                            value: "VISA_ONLY",
                            label: "Visa Desk Only",
                          },
                          {
                            value: "TOUR_PACKAGE",
                            label: "Tour Package",
                          },
                        ]}
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="cg-customer-name" className={LABEL_CLASS}>
                          Traveler Full Name *
                        </label>
                        <input
                          id="cg-customer-name"
                          type="text"
                          required
                          value={customerName}
                          onChange={(e) => setCustomerName(e.target.value)}
                          placeholder="e.g., Ananya Sharma"
                          className={INPUT_CLASS}
                        />
                        {fieldErrors.customerName && (
                          <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                            {fieldErrors.customerName}
                          </p>
                        )}
                      </div>

                      <div>
                        <label htmlFor="cg-phone" className={LABEL_CLASS}>
                          Mobile Phone *
                        </label>
                        <input
                          id="cg-phone"
                          type="tel"
                          required
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+91 98111 00000"
                          className={INPUT_CLASS}
                        />
                        {fieldErrors.phone && (
                          <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                            {fieldErrors.phone}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <div className="mb-1.5 flex items-center justify-between gap-2">
                          <label
                            htmlFor="cg-whatsapp"
                            className="text-xs font-semibold tracking-tight text-[var(--fy-ink-2)]"
                          >
                            WhatsApp Number
                          </label>
                          <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--fy-muted)] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={sameAsPhone}
                              onChange={(e) => setSameAsPhone(e.target.checked)}
                              className="h-3.5 w-3.5 rounded accent-[var(--fy-a)]"
                            />
                            Same as phone
                          </label>
                        </div>
                        <input
                          id="cg-whatsapp"
                          type="tel"
                          disabled={sameAsPhone}
                          value={sameAsPhone ? phone : whatsappNumber}
                          onChange={(e) => setWhatsappNumber(e.target.value)}
                          placeholder="+91 98111 00000"
                          className={`${INPUT_CLASS} disabled:opacity-60`}
                        />
                        {fieldErrors.whatsappNumber && (
                          <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                            {fieldErrors.whatsappNumber}
                          </p>
                        )}
                      </div>

                      <div>
                        <label htmlFor="cg-email" className={LABEL_CLASS}>
                          Email Address (Optional)
                        </label>
                        <input
                          id="cg-email"
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="traveler@example.com"
                          className={INPUT_CLASS}
                        />
                        {fieldErrors.email && (
                          <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                            {fieldErrors.email}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="cg-destination" className={LABEL_CLASS}>
                          Destination / Visa Country *
                        </label>
                        <input
                          id="cg-destination"
                          type="text"
                          required
                          value={destinationInterest}
                          onChange={(e) =>
                            onDestinationInterestChange(e.target.value)
                          }
                          placeholder="e.g., Dubai, UAE or Kashmir Valley"
                          className={INPUT_CLASS}
                        />
                        {fieldErrors.destinationInterest && (
                          <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                            {fieldErrors.destinationInterest}
                          </p>
                        )}
                      </div>

                      <div>
                        <label htmlFor="cg-package" className={LABEL_CLASS}>
                          Tour Package (Optional)
                        </label>
                        <select
                          id="cg-package"
                          value={packageId}
                          onChange={(e) => onPackageChange(e.target.value)}
                          className={INPUT_CLASS}
                        >
                          <option value="">
                            Custom Destination / Standalone Visa
                          </option>
                          {packages.map((pkg) => (
                            <option key={pkg.id} value={pkg.id}>
                              {pkg.title} ({formatInr(pkg.basePriceInr)})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                      <div>
                        <label htmlFor="cg-travel-date" className={LABEL_CLASS}>
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3 w-3" strokeWidth={1.75} />
                            Preferred Travel Date
                          </span>
                        </label>
                        <input
                          id="cg-travel-date"
                          type="date"
                          value={travelDate}
                          onChange={(e) => setTravelDate(e.target.value)}
                          className={INPUT_CLASS}
                        />
                      </div>

                      <div>
                        <label htmlFor="cg-travelers" className={LABEL_CLASS}>
                          <span className="inline-flex items-center gap-1">
                            <Users className="h-3 w-3" strokeWidth={1.75} />
                            Travelers *
                          </span>
                        </label>
                        <input
                          id="cg-travelers"
                          type="number"
                          min={1}
                          max={100}
                          required
                          value={travelersCount}
                          onChange={(e) => setTravelersCount(e.target.value)}
                          className={`${INPUT_CLASS} fy-nums`}
                        />
                        {fieldErrors.travelersCount && (
                          <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                            {fieldErrors.travelersCount}
                          </p>
                        )}
                      </div>

                      <div>
                        <label htmlFor="cg-budget" className={LABEL_CLASS}>
                          Est. Total Budget (INR)
                        </label>
                        <input
                          id="cg-budget"
                          type="number"
                          min={0}
                          step={500}
                          value={budgetInr}
                          onChange={(e) => setBudgetInr(e.target.value)}
                          placeholder="e.g., 110000"
                          className={`${INPUT_CLASS} fy-nums`}
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="cg-notes" className={LABEL_CLASS}>
                        Special Notes, Departure City or Visa Details
                      </label>
                      <textarea
                        id="cg-notes"
                        rows={3}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Mention departure city, hotel category, ECR passport OTB need, or urgent 48h departure window..."
                        className={INPUT_CLASS}
                      />
                    </div>

                    {errorMessage && (
                      <div
                        role="alert"
                        className="flex items-start gap-2.5 rounded-2xl border border-[var(--fy-danger-bd)] bg-[var(--fy-danger-bg)] px-4 py-3 text-xs font-medium text-[var(--fy-danger-fg)]"
                      >
                        <AlertCircle
                          className="mt-0.5 h-4 w-4 shrink-0"
                          strokeWidth={1.75}
                        />
                        <span>{errorMessage}</span>
                      </div>
                    )}

                    <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
                      <p className="text-[11px] text-[var(--fy-muted)]">
                        Visa processing follows ChaloGhoomne 48h correction &amp;
                        advance fee terms below.
                      </p>
                      <Magnetic disabled={submitting}>
                        <button
                          type="submit"
                          disabled={submitting}
                          className="fy-primary h-11 w-full px-6 text-sm sm:w-auto"
                        >
                          {submitting ? (
                            <>
                              <Loader2
                                className="h-4 w-4 animate-spin"
                                strokeWidth={1.75}
                              />
                              <span>Submitting Request...</span>
                            </>
                          ) : (
                            <>
                              <Send className="h-4 w-4" strokeWidth={1.75} />
                              <span>Generate Enquiry Reference</span>
                              <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                            </>
                          )}
                        </button>
                      </Magnetic>
                    </div>
                  </motion.form>
                )}
              </AnimatePresence>
            </Card>
          </div>
        </div>
      </div>
    </section>
  );
}

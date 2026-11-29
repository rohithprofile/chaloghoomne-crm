import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type {
  VisaComplianceInfo,
  VisaDocumentItem,
  VisaDocumentStatus,
} from "@/types/crm";

const HOURS_48_MS = 48 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const REF_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export const DEFAULT_VISA_CHECKLIST: VisaDocumentItem[] = [
  { key: "passport", label: "Passport Front & Back", status: "MISSING" },
  { key: "photo", label: "White-BG Photo 35x45mm", status: "MISSING" },
  {
    key: "itinerary",
    label: "Confirmed Flight & Hotel Itinerary",
    status: "MISSING",
  },
  { key: "financials", label: "Bank Statement / 3-Yr ITR", status: "MISSING" },
  {
    key: "noc_employment",
    label: "NOC / Employment or Business Proof",
    status: "MISSING",
  },
];

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function formatInr(amount: number): string {
  if (!Number.isFinite(amount)) {
    return inrFormatter.format(0);
  }
  return inrFormatter.format(Math.round(amount));
}

export function normalizeWhatsAppPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) {
    return `91${digits}`;
  }
  if (digits.length === 11 && digits.startsWith("0")) {
    return `91${digits.slice(1)}`;
  }
  return digits;
}

export function buildWhatsAppDeepLink(phone: string, text: string): string {
  const digits = normalizeWhatsAppPhone(phone);
  const encodedText = encodeURIComponent(text);
  return digits
    ? `https://wa.me/${digits}?text=${encodedText}`
    : `https://wa.me/?text=${encodedText}`;
}

function toValidDate(value: Date | string | null | undefined): Date | null {
  if (!value) {
    return null;
  }
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function isDocumentStatus(value: unknown): value is VisaDocumentStatus {
  return value === "MISSING" || value === "RECEIVED" || value === "VERIFIED";
}

/**
 * Normalizes both status-based checklists ({ status }) and legacy seeded
 * boolean checklists ({ submitted, verified }) into VisaDocumentItem[].
 */
export function normalizeVisaChecklist(raw: unknown): VisaDocumentItem[] {
  if (!Array.isArray(raw)) {
    return [];
  }

  const items: VisaDocumentItem[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") {
      continue;
    }
    const record = entry as Record<string, unknown>;
    if (typeof record.key !== "string" || typeof record.label !== "string") {
      continue;
    }

    let status: VisaDocumentStatus;
    if (isDocumentStatus(record.status)) {
      status = record.status;
    } else if (record.verified === true) {
      status = "VERIFIED";
    } else if (record.submitted === true) {
      status = "RECEIVED";
    } else {
      status = "MISSING";
    }

    const remark =
      typeof record.remark === "string" && record.remark.trim().length > 0
        ? record.remark.trim()
        : undefined;

    items.push({
      key: record.key,
      label: record.label,
      status,
      ...(remark ? { remark } : {}),
    });
  }
  return items;
}

export function computeVisaCompliance(
  visa: {
    travelDate: Date | string | null;
    submissionDate: Date | string | null;
    correctionInformedAt: Date | string | null;
    processingSlaDays: number;
    documentChecklist: unknown;
    status?: string;
  },
  now: Date = new Date(),
): VisaComplianceInfo {
  const checklist = normalizeVisaChecklist(visa.documentChecklist);
  const totalDocs = checklist.length;
  const verifiedDocs = checklist.filter(
    (item) => item.status === "VERIFIED",
  ).length;

  const travelDate = toValidDate(visa.travelDate);
  const submissionDate = toValidDate(visa.submissionDate);
  const correctionInformed = toValidDate(visa.correctionInformedAt);

  const correctionDeadline = travelDate
    ? new Date(travelDate.getTime() - HOURS_48_MS)
    : null;
  const correctionDeadlineAt = correctionDeadline
    ? correctionDeadline.toISOString()
    : null;

  const nowMs = now.getTime();
  const isWithin48hWindow = Boolean(
    travelDate &&
      correctionDeadline &&
      nowMs >= correctionDeadline.getTime() &&
      nowMs <= travelDate.getTime(),
  );

  const hasPendingDocs = verifiedDocs < totalDocs;
  const isCorrectionLate = Boolean(
    correctionDeadline &&
      ((correctionInformed &&
        correctionInformed.getTime() > correctionDeadline.getTime()) ||
        (!correctionInformed &&
          hasPendingDocs &&
          nowMs > correctionDeadline.getTime())),
  );

  const slaDays =
    Number.isFinite(visa.processingSlaDays) && visa.processingSlaDays > 0
      ? visa.processingSlaDays
      : 0;
  const slaDeadline = submissionDate
    ? new Date(submissionDate.getTime() + slaDays * DAY_MS)
    : null;
  const slaDeadlineAt = slaDeadline ? slaDeadline.toISOString() : null;

  const isTerminalVisa =
    visa.status === "APPROVED" || visa.status === "REJECTED";
  const isSlaBreached = Boolean(
    !isTerminalVisa && slaDeadline && nowMs > slaDeadline.getTime(),
  );

  return {
    correctionDeadlineAt,
    isWithin48hWindow,
    isCorrectionLate,
    slaDeadlineAt,
    isSlaBreached,
    verifiedDocs,
    totalDocs,
  };
}

export function generateRefCode(prefix: "CG-LD" | "CG-VS" | "CG-BK"): string {
  const year = new Date().getFullYear();
  const suffixLength = 6;
  const chars: string[] = [];

  if (typeof globalThis.crypto?.getRandomValues === "function") {
    const bytes = new Uint8Array(suffixLength);
    globalThis.crypto.getRandomValues(bytes);
    for (const byte of bytes) {
      chars.push(REF_ALPHABET[byte % REF_ALPHABET.length]);
    }
  } else {
    for (let i = 0; i < suffixLength; i += 1) {
      const idx = Math.floor(Math.random() * REF_ALPHABET.length);
      chars.push(REF_ALPHABET[idx]);
    }
  }

  return `${prefix}-${year}-${chars.join("")}`;
}

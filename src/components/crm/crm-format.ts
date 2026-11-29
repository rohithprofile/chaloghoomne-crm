import type { StatusTone } from "@/components/ui/fernly-primitives";
import type {
  AiLeadSummary,
  BookingStatusType,
  CrmEntityType,
  DashboardStatsPayload,
  FollowUpChannelType,
  FollowUpStatusType,
  InquiryTypeVal,
  LeadSourceType,
  LeadStatusType,
  PackageCategoryType,
  PaymentStatusType,
  UserRole,
  VisaComplianceInfo,
  VisaDocumentItem,
  VisaStatusType,
  VisaTypeVal,
} from "@/types/crm";

export type AccentKey = "emerald" | "ocean" | "teal" | "ember";

export const FERNLY_ACCENTS: Record<
  AccentKey,
  { key: AccentKey; label: string; hex: string; description: string }
> = {
  emerald: {
    key: "emerald",
    label: "Forest Emerald",
    hex: "#1d7347",
    description: "ChaloGhoomne botanical emerald default",
  },
  ocean: {
    key: "ocean",
    label: "Ocean Cobalt",
    hex: "#1f4fa8",
    description: "Maritime cobalt for international visa desks",
  },
  teal: {
    key: "teal",
    label: "Lagoon Teal",
    hex: "#0f766e",
    description: "Tropical teal tuned for leisure escapes",
  },
  ember: {
    key: "ember",
    label: "Atelier Ember",
    hex: "#b1491d",
    description: "Warm terracotta accent for high-contrast review",
  },
};

export const LEAD_STATUS_ORDER: LeadStatusType[] = [
  "NEW_ENQUIRY",
  "CONTACTED",
  "QUOTED",
  "NEGOTIATING",
  "BOOKED",
  "LOST",
];

export const LEAD_STATUS_META: Record<
  LeadStatusType,
  { label: string; shortLabel: string; tone: StatusTone; dotClass: string }
> = {
  NEW_ENQUIRY: {
    label: "New Enquiry",
    shortLabel: "New",
    tone: "info",
    dotClass: "bg-blue-500",
  },
  CONTACTED: {
    label: "Contacted",
    shortLabel: "Contacted",
    tone: "neutral",
    dotClass: "bg-stone-500",
  },
  QUOTED: {
    label: "Quoted",
    shortLabel: "Quoted",
    tone: "warn",
    dotClass: "bg-amber-500",
  },
  NEGOTIATING: {
    label: "Negotiating",
    shortLabel: "Negotiating",
    tone: "warn",
    dotClass: "bg-orange-500",
  },
  BOOKED: {
    label: "Booked",
    shortLabel: "Booked",
    tone: "success",
    dotClass: "bg-emerald-500",
  },
  LOST: {
    label: "Lost",
    shortLabel: "Lost",
    tone: "danger",
    dotClass: "bg-rose-500",
  },
};

export const LEAD_SOURCE_LABELS: Record<LeadSourceType, string> = {
  LANDING_PAGE: "Landing Page",
  WHATSAPP: "WhatsApp",
  REFERRAL: "Referral",
  B2B_AGENT: "B2B Agent",
  WALK_IN: "Walk-In",
  INSTAGRAM: "Instagram",
};

export const INQUIRY_TYPE_LABELS: Record<InquiryTypeVal, string> = {
  VISA_ONLY: "Visa Only",
  TOUR_PACKAGE: "Tour Package",
  VISA_AND_PACKAGE: "Visa + Package",
};

export const FOLLOWUP_CHANNEL_LABELS: Record<FollowUpChannelType, string> = {
  WHATSAPP: "WhatsApp",
  CALL: "Phone Call",
  EMAIL: "Email",
  MEETING: "Meeting",
};

export const FOLLOWUP_STATUS_META: Record<
  FollowUpStatusType,
  { label: string; tone: StatusTone }
> = {
  PENDING: { label: "Pending", tone: "warn" },
  COMPLETED: { label: "Completed", tone: "success" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
};

export const VISA_STATUS_ORDER: VisaStatusType[] = [
  "DOCUMENTS_PENDING",
  "UNDER_REVIEW",
  "SUBMITTED_TO_EMBASSY",
  "BLACKLIST_HOLD",
  "APPROVED",
  "REJECTED",
];

export const VISA_STATUS_META: Record<
  VisaStatusType,
  { label: string; shortLabel: string; tone: StatusTone }
> = {
  DOCUMENTS_PENDING: {
    label: "Documents Pending",
    shortLabel: "Docs Pending",
    tone: "warn",
  },
  UNDER_REVIEW: {
    label: "Under Review",
    shortLabel: "Reviewing",
    tone: "info",
  },
  SUBMITTED_TO_EMBASSY: {
    label: "Submitted to Embassy",
    shortLabel: "Embassy",
    tone: "info",
  },
  BLACKLIST_HOLD: {
    label: "Blacklist Hold",
    shortLabel: "Blacklist Hold",
    tone: "danger",
  },
  APPROVED: {
    label: "Approved",
    shortLabel: "Approved",
    tone: "success",
  },
  REJECTED: {
    label: "Rejected",
    shortLabel: "Rejected",
    tone: "danger",
  },
};

export const VISA_TYPE_LABELS: Record<VisaTypeVal, string> = {
  TOURIST: "Tourist",
  BUSINESS: "Business",
  TRANSIT: "Transit",
  E_VISA: "E-Visa",
  STICKER_VISA: "Sticker Visa",
};

export const PAYMENT_STATUS_META: Record<
  PaymentStatusType,
  { label: string; tone: StatusTone }
> = {
  PENDING: { label: "Pending", tone: "danger" },
  PARTIAL: { label: "Partial", tone: "warn" },
  PAID: { label: "Paid", tone: "success" },
  REFUNDED: { label: "Refunded", tone: "neutral" },
};

export const BOOKING_STATUS_META: Record<
  BookingStatusType,
  { label: string; tone: StatusTone }
> = {
  CONFIRMED: { label: "Confirmed", tone: "success" },
  IN_PROGRESS: { label: "In Progress", tone: "info" },
  COMPLETED: { label: "Completed", tone: "success" },
  CANCELLED: { label: "Cancelled", tone: "danger" },
};

export const USER_ROLE_META: Record<
  UserRole,
  { label: string; tone: StatusTone }
> = {
  SUPER_ADMIN: { label: "Super Admin", tone: "success" },
  ADMIN: { label: "Admin", tone: "info" },
  AGENT: { label: "Visa Executive", tone: "neutral" },
};

export function formatDate(
  value: string | Date | null | undefined,
  fallback = "Flexible",
): string {
  if (!value) return fallback;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatDateTime(
  value: string | Date | null | undefined,
  fallback = "Not scheduled",
): string {
  if (!value) return fallback;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatRelativeTime(value: string | Date | null | undefined): string {
  if (!value) return "just now";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "just now";
  const diffMs = date.getTime() - Date.now();
  const absSec = Math.round(Math.abs(diffMs) / 1000);
  if (absSec < 45) return diffMs < 0 ? "just now" : "in seconds";
  const absMin = Math.round(absSec / 60);
  if (absMin < 60) return diffMs < 0 ? `${absMin}m ago` : `in ${absMin}m`;
  const absHours = Math.round(absMin / 60);
  if (absHours < 48) return diffMs < 0 ? `${absHours}h ago` : `in ${absHours}h`;
  const absDays = Math.round(absHours / 24);
  return diffMs < 0 ? `${absDays}d ago` : `in ${absDays}d`;
}

export function toDateInputValue(value: string | Date | null | undefined): string {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function toDatetimeLocalValue(
  value: string | Date | null | undefined,
): string {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `${y}-${m}-${d}T${hh}:${mm}`;
}

export function getEntityRoute(entity: CrmEntityType, entityId?: string): string {
  switch (entity) {
    case "LEAD":
    case "AI":
      return entityId && entityId.length > 4
        ? `/dashboard/leads?leadId=${encodeURIComponent(entityId)}`
        : "/dashboard/leads";
    case "FOLLOWUP":
      return "/dashboard/followups";
    case "VISA":
      return "/dashboard/visas";
    case "BOOKING":
      return "/dashboard/bookings";
    case "PACKAGE":
      return "/dashboard/packages";
    case "USER":
      return "/dashboard/team";
    default:
      return "/dashboard";
  }
}

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: Record<string, string[] | undefined>;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: Record<string, string[] | undefined>,
  ) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function apiFetch<T>(
  input: string,
  init?: RequestInit,
): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(input, {
    ...init,
    headers,
    cache: "no-store",
  });

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const errObj =
      payload && typeof payload === "object" && "error" in payload
        ? (payload as {
            error?: {
              code?: string;
              message?: string;
              details?: Record<string, string[] | undefined>;
            };
          }).error
        : undefined;

    throw new ApiClientError(
      response.status,
      errObj?.code ?? `HTTP_${response.status}`,
      errObj?.message ?? `Request failed (${response.status}).`,
      errObj?.details,
    );
  }

  return payload as T;
}

export function unwrapList<T>(payload: unknown, keys: string[]): T[] {
  if (Array.isArray(payload)) {
    return payload as T[];
  }
  if (payload && typeof payload === "object") {
    const rec = payload as Record<string, unknown>;
    for (const key of keys) {
      if (Array.isArray(rec[key])) {
        return rec[key] as T[];
      }
    }
    if (Array.isArray(rec.data)) {
      return rec.data as T[];
    }
    if (Array.isArray(rec.items)) {
      return rec.items as T[];
    }
  }
  return [];
}

export function unwrapEntity<T>(payload: unknown, keys: string[]): T {
  if (payload && typeof payload === "object" && !Array.isArray(payload)) {
    const rec = payload as Record<string, unknown>;
    for (const key of keys) {
      if (rec[key] && typeof rec[key] === "object") {
        return rec[key] as T;
      }
    }
    if (rec.data && typeof rec.data === "object") {
      return rec.data as T;
    }
  }
  return payload as T;
}

/* -------------------------------------------------------------------------- */
/* Shared CRM Data Transfer Types                                             */
/* -------------------------------------------------------------------------- */

export interface TourPackageRecord {
  id: string;
  title: string;
  slug: string;
  category: PackageCategoryType;
  destination: string;
  country: string;
  durationDays: number;
  durationNights: number;
  basePriceInr: number;
  visaRequired: boolean;
  defaultVisaSlaDays: number;
  inclusions: string[];
  itineraryHighlights: string[];
  imageUrl: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TeamUserRecord {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  _count?: {
    leads?: number;
    followUps?: number;
    visas?: number;
  };
}

export interface LeadSummaryBasic {
  id: string;
  referenceCode: string;
  customerName: string;
  phone: string;
  whatsappNumber: string | null;
  email: string | null;
  destinationInterest: string;
  status: LeadStatusType;
  travelDate?: string | null;
  travelersCount?: number;
}

export interface FollowUpRecord {
  id: string;
  leadId: string;
  assignedToId: string | null;
  channel: FollowUpChannelType;
  scheduledAt: string;
  status: FollowUpStatusType;
  remarks: string;
  outcome: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  lead?: LeadSummaryBasic;
  assignedTo?: { id: string; name: string; email?: string } | null;
}

export interface VisaRecord {
  id: string;
  applicationRef: string;
  leadId: string;
  bookingId: string | null;
  handledById: string | null;
  country: string;
  visaType: VisaTypeVal;
  processingSlaDays: number;
  status: VisaStatusType;
  documentChecklist: VisaDocumentItem[];
  feeAmountInr: number;
  feePaidInAdvance: boolean;
  otbRequired: boolean;
  otbCleared: boolean;
  travelDate: string | null;
  correctionInformedAt: string | null;
  submissionDate: string | null;
  expectedDecisionDate: string | null;
  embassyRemarks: string | null;
  createdAt: string;
  updatedAt: string;
  compliance?: VisaComplianceInfo;
  lead?: LeadSummaryBasic;
  handledBy?: { id: string; name: string } | null;
  booking?: { id: string; bookingRef: string } | null;
}

export interface BookingRecord {
  id: string;
  bookingRef: string;
  leadId: string;
  packageId: string;
  travelStartDate: string;
  travelEndDate: string;
  travelersCount: number;
  totalAmountInr: number;
  paidAmountInr: number;
  paymentStatus: PaymentStatusType;
  bookingStatus: BookingStatusType;
  specialRequests: string | null;
  createdAt: string;
  updatedAt: string;
  lead?: LeadSummaryBasic;
  package?: {
    id: string;
    title: string;
    destination: string;
    country: string;
    durationDays: number;
    durationNights: number;
    basePriceInr: number;
    imageUrl: string;
  };
}

export interface AiLogRecord {
  id: string;
  leadId: string;
  type: "LEAD_SUMMARY" | "WHATSAPP_REPLY";
  intent: string | null;
  tone: string | null;
  generatedOutput: string;
  modelUsed: string;
  latencyMs: number;
  createdAt: string;
}

export interface LeadRecord {
  id: string;
  referenceCode: string;
  customerName: string;
  phone: string;
  whatsappNumber: string | null;
  email: string | null;
  source: LeadSourceType;
  inquiryType: InquiryTypeVal;
  destinationInterest: string;
  travelDate: string | null;
  travelersCount: number;
  budgetInr: number | null;
  notes: string | null;
  status: LeadStatusType;
  packageId: string | null;
  assignedToId: string | null;
  aiSummaryJson: AiLeadSummary | null;
  aiSummaryHash: string | null;
  aiSummaryUpdatedAt: string | null;
  createdAt: string;
  updatedAt: string;
  package?: {
    id: string;
    title: string;
    destination: string;
    country: string;
    durationDays: number;
    durationNights: number;
    basePriceInr: number;
    visaRequired: boolean;
    defaultVisaSlaDays: number;
    inclusions?: string[];
  } | null;
  assignedTo?: { id: string; name: string; email?: string; role?: UserRole } | null;
  _count?: {
    followUps?: number;
    visas?: number;
    bookings?: number;
  };
}

export interface LeadDetailRecord extends LeadRecord {
  followUps: FollowUpRecord[];
  visas: VisaRecord[];
  bookings: BookingRecord[];
  aiLogs?: AiLogRecord[];
}

export interface DashboardActivityBar {
  label: string;
  full: string;
  value: number;
  kind: "plan" | "mid" | "light" | "dark";
}

export interface DashboardStatsExtended extends DashboardStatsPayload {
  weeklyActivity?: DashboardActivityBar[];
  urgentFollowUps?: FollowUpRecord[];
  urgentVisas?: VisaRecord[];
}

export interface HealthPayload {
  ok: boolean;
  status: string;
  database: {
    connected: boolean;
    latencyMs: number;
  };
  ai: {
    configured: boolean;
    model: string;
  };
  auth: {
    jwtConfigured: boolean;
    inviteCodeConfigured: boolean;
  };
  timestamp: string;
}

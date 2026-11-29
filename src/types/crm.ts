export type UserRole = "SUPER_ADMIN" | "ADMIN" | "AGENT";

export type PackageCategoryType = "DOMESTIC" | "INTERNATIONAL";

export type LeadSourceType =
  | "LANDING_PAGE"
  | "WHATSAPP"
  | "REFERRAL"
  | "B2B_AGENT"
  | "WALK_IN"
  | "INSTAGRAM";

export type InquiryTypeVal = "VISA_ONLY" | "TOUR_PACKAGE" | "VISA_AND_PACKAGE";

export type LeadStatusType =
  | "NEW_ENQUIRY"
  | "CONTACTED"
  | "QUOTED"
  | "NEGOTIATING"
  | "BOOKED"
  | "LOST";

export type FollowUpChannelType = "WHATSAPP" | "CALL" | "EMAIL" | "MEETING";

export type FollowUpStatusType = "PENDING" | "COMPLETED" | "CANCELLED";

export type VisaTypeVal =
  | "TOURIST"
  | "BUSINESS"
  | "TRANSIT"
  | "E_VISA"
  | "STICKER_VISA";

export type VisaStatusType =
  | "DOCUMENTS_PENDING"
  | "UNDER_REVIEW"
  | "SUBMITTED_TO_EMBASSY"
  | "BLACKLIST_HOLD"
  | "APPROVED"
  | "REJECTED";

export type PaymentStatusType = "PENDING" | "PARTIAL" | "PAID" | "REFUNDED";

export type BookingStatusType =
  | "CONFIRMED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED";

export type AiTypeVal = "LEAD_SUMMARY" | "WHATSAPP_REPLY";

export type CrmEntityType =
  | "LEAD"
  | "FOLLOWUP"
  | "VISA"
  | "BOOKING"
  | "PACKAGE"
  | "USER"
  | "AI";

export type CrmActionType = "CREATED" | "UPDATED" | "DELETED" | "AI_GENERATED";

export type VisaDocumentStatus = "MISSING" | "RECEIVED" | "VERIFIED";

export interface VisaDocumentItem {
  key: string;
  label: string;
  status: VisaDocumentStatus;
  remark?: string;
}

export interface AiLeadSummary {
  temperature: "HOT" | "WARM" | "COLD";
  intentScore: number;
  travelerProfile: string;
  keyRequirements: string[];
  visaReadiness: string;
  risksOrBlockers: string[];
  recommendedNextAction: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface CrmEventItem {
  id: number;
  entity: CrmEntityType;
  action: CrmActionType;
  entityId: string;
  title: string;
  detail: string | null;
  actorName: string;
  createdAt: string;
}

export interface VisaComplianceInfo {
  correctionDeadlineAt: string | null;
  isWithin48hWindow: boolean;
  isCorrectionLate: boolean;
  slaDeadlineAt: string | null;
  isSlaBreached: boolean;
  verifiedDocs: number;
  totalDocs: number;
}

export interface DashboardStatsPayload {
  leads: {
    total: number;
    active: number;
    booked: number;
    lost: number;
    conversionRatePct: number;
    byStatus: Record<LeadStatusType, number>;
  };
  revenue: {
    totalBookings: number;
    confirmedOrActiveBookings: number;
    totalRevenueInr: number;
    collectedInr: number;
    pendingBalanceInr: number;
  };
  followUps: {
    overdue: number;
    dueToday: number;
    upcoming: number;
    completed: number;
    pendingTotal: number;
  };
  visas: {
    total: number;
    dubaiSlaWatch: number;
    correction48hAlerts: number;
    blacklistHolds: number;
    otbPending: number;
    approved: number;
    inProgress: number;
    pendingDocs: number;
    slaBreached: number;
  };
  recentEvents: CrmEventItem[];
  latestEventId: number;
  generatedAt: string;
}

export type WhatsAppIntent =
  | "quote"
  | "doc-request"
  | "48h-alert"
  | "blacklist-hold"
  | "otb-clearance"
  | "visa-approved"
  | "follow-up"
  | "payment-reminder";

export type WhatsAppTone = "warm" | "concise" | "urgent" | "formal";

export interface LeadSummaryResponsePayload {
  summary: AiLeadSummary;
  cached: boolean;
  updatedAt: string;
  modelUsed: string;
  latencyMs?: number;
}

export interface WhatsAppReplyResponsePayload {
  replyText: string;
  suggestedNextStep: string;
  whatsappDeepLink: string;
  groundingSources: string[];
  modelUsed: string;
  latencyMs: number;
}

export type PublicChatSuggestedAction =
  | "none"
  | "enquire"
  | "visa_check"
  | "packages";

export interface PublicChatTurn {
  role: "user" | "assistant";
  text: string;
}

export interface PublicChatResponsePayload {
  reply: string;
  inDomain: boolean;
  suggestedAction: PublicChatSuggestedAction;
  recommendedPackageSlug: string | null;
  modelUsed: string;
  latencyMs: number;
}

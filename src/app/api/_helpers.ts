import { NextResponse } from "next/server";
import { PaymentStatus, Prisma, type CrmEvent } from "@prisma/client";
import { computeVisaCompliance, normalizeVisaChecklist } from "@/lib/utils";
import type { CrmEventItem, VisaComplianceInfo, VisaDocumentItem } from "@/types/crm";

export function apiError(
  status: number,
  code: string,
  message: string,
  details?: unknown,
  headers?: HeadersInit,
): NextResponse {
  return NextResponse.json(
    {
      error: {
        code,
        message,
        ...(details !== undefined ? { details } : {}),
      },
    },
    { status, headers },
  );
}

export function rateLimitExceededResponse(retryAfterSec: number): NextResponse {
  return apiError(
    429,
    "RATE_LIMITED",
    `Too many requests. Please try again in ${retryAfterSec} seconds.`,
    { retryAfterSec },
    { "Retry-After": String(retryAfterSec) },
  );
}

export function handleRouteError(
  error: unknown,
  contextLabel: string,
): NextResponse {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return apiError(
        409,
        "CONFLICT",
        "A record with this unique identifier already exists.",
        error.meta?.target,
      );
    }
    if (error.code === "P2025") {
      return apiError(404, "NOT_FOUND", "Requested record was not found.");
    }
    if (error.code === "P2003") {
      return apiError(
        400,
        "INVALID_REFERENCE",
        "One or more referenced records do not exist.",
      );
    }
    if (error.code === "P2014") {
      return apiError(
        409,
        "RELATION_RESTRICTED",
        "This record cannot be deleted while dependent records exist.",
      );
    }
  }

  console.error(`[API:${contextLabel}]`, error);
  return apiError(
    500,
    "INTERNAL_ERROR",
    "An unexpected server error occurred.",
  );
}

export function isDubaiOrUae(text: string | null | undefined): boolean {
  if (!text) return false;
  return /\b(dubai|uae|united arab emirates|abu dhabi|sharjah)\b/i.test(text);
}

export function derivePaymentStatus(
  paidAmountInr: number,
  totalAmountInr: number,
  explicit?: PaymentStatus,
): PaymentStatus {
  if (explicit === PaymentStatus.REFUNDED) {
    return PaymentStatus.REFUNDED;
  }
  if (totalAmountInr > 0 && paidAmountInr >= totalAmountInr) {
    return PaymentStatus.PAID;
  }
  if (paidAmountInr > 0) {
    return PaymentStatus.PARTIAL;
  }
  return PaymentStatus.PENDING;
}

export function serializeCrmEvent(evt: CrmEvent): CrmEventItem {
  return {
    id: evt.id,
    entity: evt.entity,
    action: evt.action,
    entityId: evt.entityId,
    title: evt.title,
    detail: evt.detail ?? null,
    actorName: evt.actorName,
    createdAt: evt.createdAt.toISOString(),
  };
}

export function enrichVisaRecord<
  T extends {
    travelDate: Date | string | null;
    submissionDate: Date | string | null;
    correctionInformedAt: Date | string | null;
    processingSlaDays: number;
    documentChecklist: unknown;
    status?: string;
  },
>(
  visa: T,
  now: Date = new Date(),
): Omit<T, "documentChecklist"> & {
  documentChecklist: VisaDocumentItem[];
  compliance: VisaComplianceInfo;
} {
  return {
    ...visa,
    documentChecklist: normalizeVisaChecklist(visa.documentChecklist),
    compliance: computeVisaCompliance(visa, now),
  };
}

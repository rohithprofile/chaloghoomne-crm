import { NextResponse } from "next/server";
import {
  AiLeadNotFoundError,
  AiNotConfiguredError,
  AiUpstreamUnavailableError,
  generateLeadSummary,
} from "@/lib/ai/gemini";
import { requireAdminSession } from "@/lib/auth";
import { checkRateLimit, getRequestClientIp } from "@/lib/rate-limit";
import { aiLeadSummarySchema, parseJsonBody } from "@/lib/validations/crm";
import {
  apiError,
  handleRouteError,
  rateLimitExceededResponse,
} from "@/app/api/_helpers";

export async function POST(req: Request): Promise<NextResponse> {
  const auth = await requireAdminSession();
  if (auth.error) {
    return auth.error;
  }

  const userRl = checkRateLimit(`ai-user:${auth.user.id}`, 20, 60_000);
  if (!userRl.allowed) {
    return rateLimitExceededResponse(userRl.retryAfterSec);
  }
  const ipRl = checkRateLimit(`ai-ip:${getRequestClientIp(req)}`, 30, 60_000);
  if (!ipRl.allowed) {
    return rateLimitExceededResponse(ipRl.retryAfterSec);
  }

  const parsed = await parseJsonBody(req, aiLeadSummarySchema);
  if (parsed.error) {
    return parsed.error;
  }

  try {
    const result = await generateLeadSummary(
      parsed.data.leadId,
      auth.user.name,
      parsed.data.forceRefresh,
    );
    return NextResponse.json(result, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof AiNotConfiguredError) {
      return apiError(503, "AI_NOT_CONFIGURED", error.message);
    }
    if (error instanceof AiUpstreamUnavailableError) {
      return apiError(503, "AI_TEMPORARILY_UNAVAILABLE", error.message);
    }
    if (error instanceof AiLeadNotFoundError) {
      return apiError(404, "NOT_FOUND", error.message);
    }
    return handleRouteError(error, "POST /api/ai/lead-summary");
  }
}

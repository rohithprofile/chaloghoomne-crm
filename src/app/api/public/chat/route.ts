import { NextResponse } from "next/server";
import {
  AiNotConfiguredError,
  AiUpstreamUnavailableError,
  generatePublicConciergeReply,
} from "@/lib/ai/gemini";
import { checkRateLimit, getRequestClientIp } from "@/lib/rate-limit";
import { parseJsonBody, publicChatSchema } from "@/lib/validations/crm";
import {
  apiError,
  handleRouteError,
  rateLimitExceededResponse,
} from "@/app/api/_helpers";

const MAX_CHAT_PAYLOAD_BYTES = 16_384;

export async function POST(req: Request): Promise<NextResponse> {
  const contentLengthHeader = req.headers.get("content-length");
  if (contentLengthHeader) {
    const declaredSize = Number(contentLengthHeader);
    if (Number.isFinite(declaredSize) && declaredSize > MAX_CHAT_PAYLOAD_BYTES) {
      return apiError(
        400,
        "PAYLOAD_TOO_LARGE",
        "Chat request payload exceeds maximum allowed size.",
      );
    }
  }

  const clientIp = getRequestClientIp(req);

  const minuteLimit = checkRateLimit(`public-chat-min:${clientIp}`, 10, 60_000);
  if (!minuteLimit.allowed) {
    return rateLimitExceededResponse(minuteLimit.retryAfterSec);
  }

  const hourLimit = checkRateLimit(
    `public-chat-hr:${clientIp}`,
    40,
    60 * 60_000,
  );
  if (!hourLimit.allowed) {
    return rateLimitExceededResponse(hourLimit.retryAfterSec);
  }

  const globalBurstLimit = checkRateLimit("public-chat-global", 120, 60_000);
  if (!globalBurstLimit.allowed) {
    return rateLimitExceededResponse(globalBurstLimit.retryAfterSec);
  }

  const parsed = await parseJsonBody(req, publicChatSchema);
  if (parsed.error) {
    return parsed.error;
  }

  try {
    const result = await generatePublicConciergeReply({
      message: parsed.data.message,
      history: parsed.data.history,
    });

    return NextResponse.json(result, {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
        "X-RateLimit-Remaining": String(minuteLimit.remaining),
      },
    });
  } catch (error) {
    if (error instanceof AiNotConfiguredError) {
      return apiError(503, "AI_NOT_CONFIGURED", error.message);
    }
    if (error instanceof AiUpstreamUnavailableError) {
      return apiError(503, "AI_TEMPORARILY_UNAVAILABLE", error.message);
    }
    return handleRouteError(error, "POST /api/public/chat");
  }
}

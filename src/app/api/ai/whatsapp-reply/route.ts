import { NextResponse } from "next/server";
import {
  AiLeadNotFoundError,
  AiNotConfiguredError,
  generateWhatsAppReply,
} from "@/lib/ai/gemini";
import { requireAdminSession } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { aiWhatsAppReplySchema, parseJsonBody } from "@/lib/validations/crm";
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

  const rl = checkRateLimit(`ai:${auth.user.id}`, 20, 60_000);
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.retryAfterSec);
  }

  const parsed = await parseJsonBody(req, aiWhatsAppReplySchema);
  if (parsed.error) {
    return parsed.error;
  }

  try {
    const result = await generateWhatsAppReply({
      leadId: parsed.data.leadId,
      intent: parsed.data.intent,
      tone: parsed.data.tone,
      customInstruction: parsed.data.customInstruction,
      actorName: auth.user.name,
    });
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof AiNotConfiguredError) {
      return apiError(503, "AI_NOT_CONFIGURED", error.message);
    }
    if (error instanceof AiLeadNotFoundError) {
      return apiError(404, "NOT_FOUND", error.message);
    }
    return handleRouteError(error, "POST /api/ai/whatsapp-reply");
  }
}

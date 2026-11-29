import { NextResponse } from "next/server";
import { GEMINI_MODEL } from "@/lib/ai/gemini";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  const startedAt = Date.now();
  let dbConnected = false;

  try {
    await prisma.$queryRaw`SELECT 1`;
    dbConnected = true;
  } catch (error) {
    console.error("[API:health] Database connectivity check failed:", error);
  }

  const latencyMs = Date.now() - startedAt;
  const aiConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());
  const jwtConfigured = Boolean(process.env.JWT_SECRET?.trim());
  const inviteCodeConfigured = Boolean(process.env.ADMIN_INVITE_CODE?.trim());

  return NextResponse.json(
    {
      ok: dbConnected,
      status: dbConnected ? "healthy" : "degraded",
      database: {
        connected: dbConnected,
        latencyMs,
      },
      ai: {
        configured: aiConfigured,
        model: GEMINI_MODEL,
      },
      auth: {
        jwtConfigured,
        inviteCodeConfigured,
      },
      timestamp: new Date().toISOString(),
    },
    { status: dbConnected ? 200 : 503 },
  );
}

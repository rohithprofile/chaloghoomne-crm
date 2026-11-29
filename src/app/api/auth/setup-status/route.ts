import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleRouteError } from "@/app/api/_helpers";

export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  try {
    const userCount = await prisma.user.count();
    return NextResponse.json(
      {
        needsInitialSetup: userCount === 0,
        inviteCodeConfigured: Boolean(process.env.ADMIN_INVITE_CODE?.trim()),
      },
      { status: 200 },
    );
  } catch (error) {
    return handleRouteError(error, "GET /api/auth/setup-status");
  }
}

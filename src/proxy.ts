import { NextRequest, NextResponse } from "next/server";

// Must match SESSION_COOKIE_NAME in src/lib/auth.ts
const SESSION_COOKIE_NAME = "cg_session";

/**
 * Next.js 16 request proxy guarding /dashboard/* page routes.
 * Fast-redirects requests lacking the cg_session cookie to /login;
 * full JWT signature verification and DB isActive checks run in Server Components
 * and requireAdminSession() inside every API Route Handler.
 */
export function proxy(request: NextRequest): NextResponse {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value?.trim();
  if (!token) {
    const loginUrl = new URL("/login", request.url);
    const nextPath = `${request.nextUrl.pathname}${request.nextUrl.search}`;
    if (nextPath && nextPath !== "/") {
      loginUrl.searchParams.set("next", nextPath);
    }
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*"],
};

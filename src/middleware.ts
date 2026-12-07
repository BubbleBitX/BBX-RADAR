import { NextResponse, type NextRequest } from "next/server";

const PROTECTED = ["/dashboard", "/account", "/watchlists", "/admin"];

/**
 * Cookie presence is only a cheap gate. The session itself is validated
 * server-side by every protected page/API. We deliberately do not redirect
 * /login -> /dashboard on a stale cookie: that caused a redirect loop
 * (login -> dashboard -> login) until the cookie expired.
 */
export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const token = req.cookies.get("bbx_radar_session")?.value;
  const hasSession = Boolean(token);

  if (PROTECTED.some((p) => pathname.startsWith(p)) && !hasSession) {
    const url = new URL("/login", req.url);
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/account/:path*", "/watchlists/:path*", "/admin/:path*"],
};

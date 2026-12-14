import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Protect every /admin/* route except the login page. Mirrors PLAN.md auth
// flow step 4: redirect to /admin/login when no auth cookie is present.
const AUTH_COOKIE = "admin_token";

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname === "/admin/login") return NextResponse.next();

  const token = req.cookies.get(AUTH_COOKIE)?.value;
  if (!token) {
    const url = req.nextUrl.clone();
    url.pathname = "/admin/login";
    url.searchParams.set("from", pathname);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*"],
};

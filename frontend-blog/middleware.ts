import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

// Keep filename middleware.ts (proxy rename deferred per API_CONTRACT.md).
// Refreshes Supabase session cookies and redirects unauthenticated /admin/*
// requests to /admin/login (UX only; real boundary is requireAdmin()).
export async function middleware(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: ["/admin/:path*"],
};

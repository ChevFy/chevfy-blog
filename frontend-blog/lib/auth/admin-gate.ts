import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

/** Discriminated result so handlers can early-return the right status. */
export type AdminGateResult =
  | { ok: true; user: User }
  | { ok: false; status: 401 | 403; detail: string };

/**
 * Reads the Supabase session via the server client, calls getUser(), and
 * asserts user.email === process.env.ADMIN_EMAIL. No session -> 401;
 * session but wrong email -> 403. This is the real security boundary.
 */
export async function requireAdmin(): Promise<AdminGateResult> {
  let supabase;
  try {
    supabase = await createClient();
  } catch {
    return {
      ok: false,
      status: 401,
      detail: "Authentication is not configured",
    };
  }

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return { ok: false, status: 401, detail: "Authentication required" };
  }

  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const userEmail = user.email?.trim().toLowerCase();

  if (!adminEmail || !userEmail || userEmail !== adminEmail) {
    return { ok: false, status: 403, detail: "Forbidden" };
  }

  return { ok: true, user };
}

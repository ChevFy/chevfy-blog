"use client";

import { createClient } from "@/lib/supabase/client";

export interface AuthResult {
  ok: boolean;
  error?: string;
}

/**
 * Authenticates the admin via Supabase Auth (email + password).
 * Session cookies are managed by @supabase/ssr; server-side enforcement is
 * handled by middleware.ts (UX redirect) and requireAdmin() (real boundary).
 */
export async function login(
  email: string,
  password: string,
): Promise<AuthResult> {
  try {
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Authentication failed",
    };
  }
}

export async function logout(): Promise<void> {
  try {
    const supabase = createClient();
    await supabase.auth.signOut();
  } catch {
    // Ignore when Supabase client is not configured
  }
}

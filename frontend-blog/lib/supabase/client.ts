import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * createBrowserClient from @supabase/ssr; used by the admin login page for
 * signInWithPassword / signOut. Reads NEXT_PUBLIC_SUPABASE_* vars.
 * Auth only — never data queries.
 */
export function createClient(): SupabaseClient {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY must be configured",
    );
  }

  return createBrowserClient(supabaseUrl, supabaseAnonKey);
}

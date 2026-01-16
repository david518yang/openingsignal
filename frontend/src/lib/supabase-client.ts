import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";

function createSupabaseClientOrNull(): SupabaseClient | null {
  // Client-side env vars must be NEXT_PUBLIC_* to exist in the browser runtime.
  // IMPORTANT: Access env vars directly (not via dynamic keys) so Next.js can inline them at build time
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || undefined;
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    undefined;

  if (!supabaseUrl || !supabaseKey) {
    // Do not hard-crash the entire app (white screen) on public pages.
    // Components should treat null as "auth disabled / not configured".
    if (typeof window !== "undefined") {
      console.error(
        "[Supabase] Client env missing. Expected NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY (or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)."
      );
    }
    return null;
  }

  return createClient(supabaseUrl, supabaseKey, {
    auth: {
      flowType: "pkce",
      detectSessionInUrl: true,
      persistSession: true,
      autoRefreshToken: true,
    },
  });
}

const globalForSupabase = globalThis as unknown as {
  __osSupabase?: SupabaseClient | null;
};

export function getSupabaseClient(): SupabaseClient | null {
  if (globalForSupabase.__osSupabase !== undefined) {
    return globalForSupabase.__osSupabase;
  }
  const client = createSupabaseClientOrNull();
  globalForSupabase.__osSupabase = client;
  return client;
}

export const supabase = getSupabaseClient();

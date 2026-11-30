import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import { shouldDetectOAuthSessionInUrl } from "@/lib/oauth-signup-policy";

function createSupabaseClientOrNull(): SupabaseClient | null {
  // Client-side env vars must be NEXT_PUBLIC_* to exist in the browser runtime.
  // IMPORTANT: Access env vars directly (not via dynamic keys) so Next.js can inline them at build time
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || undefined;

  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() || undefined;

  if (!supabaseUrl || !supabaseKey) {
    // Do not hard-crash the entire app (white screen) on public pages.
    // Components should treat null as "auth disabled / not configured".
    if (typeof window !== "undefined") {
      console.error(
        "[Supabase] Client env missing. Expected NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY."
      );
    }

    return null;
  }

  return createClient(supabaseUrl, supabaseKey, {
    auth: {
      flowType: "pkce",
      // Site URL is `/`, so `/?code=` must not mint a session on the homepage.
      // Middleware bounces that return to /auth/callback first.
      detectSessionInUrl:
        typeof window !== "undefined" &&
        shouldDetectOAuthSessionInUrl(window.location.pathname),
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

/**
 * Forces Google's account chooser on every OAuth start.
 *
 * Without it, Google silently reuses whatever account the browser is already
 * signed into, so anyone on a shared or borrowed Chrome profile lands in the
 * wrong OpeningSignal account with no visible way to switch. The chooser also
 * carries an "Use another account" option, which is the only path for someone
 * whose Google session belongs to a teammate.
 */
export const GOOGLE_OAUTH_QUERY_PARAMS = {
  prompt: "select_account",
} as const;

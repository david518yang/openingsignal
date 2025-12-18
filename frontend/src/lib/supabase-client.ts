import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";

function getEnv(key: string): string | undefined {
  const v = process.env[key];
  if (typeof v !== "string") return undefined;
  const t = v.trim();
  return t.length > 0 ? t : undefined;
}

function createSupabaseClientOrNull(): SupabaseClient | null {
  // Client-side env vars must be NEXT_PUBLIC_* to exist in the browser runtime.
  const supabaseUrl = getEnv("NEXT_PUBLIC_SUPABASE_URL");
  const supabaseKey =
    // User-requested key name (will NOT be available in the browser unless you also
    // define a NEXT_PUBLIC_ variant; kept here for SSR/build-time environments).
    getEnv("NEXT_SUPABASE_PUBLISHABLE_KEY") ||
    getEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY") ||
    getEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY");

  if (!supabaseUrl || !supabaseKey) {
    // Do not hard-crash the entire app (white screen) on public pages.
    // Components should treat null as "auth disabled / not configured".
    if (typeof window !== "undefined") {
      console.error(
        "[Supabase] Client env missing. Expected NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_(PUBLISHABLE_KEY|ANON_KEY)."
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

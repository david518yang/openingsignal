import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";

function requireEnv(
  primaryKey: "NEXT_PUBLIC_SUPABASE_URL" | "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  fallbackKey?: "NEXT_PUBLIC_SUPABASE_ANON_KEY"
): string {
  const primary = process.env[primaryKey];
  if (primary && primary.trim().length > 0) return primary;

  if (fallbackKey) {
    const fallback = process.env[fallbackKey];
    if (fallback && fallback.trim().length > 0) return fallback;
  }

  if (fallbackKey) {
    throw new Error(
      `${primaryKey} is not set (legacy fallback: ${fallbackKey})`
    );
  }
  throw new Error(`${primaryKey} is not set`);
}

const supabaseUrl = requireEnv("NEXT_PUBLIC_SUPABASE_URL");
const supabasePublishableKey = requireEnv(
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY"
);

function createSupabaseClient(): SupabaseClient {
  return createClient(supabaseUrl, supabasePublishableKey, {
    auth: {
      flowType: "pkce",
      detectSessionInUrl: true,
      persistSession: true,
      autoRefreshToken: true,
    },
  });
}

const globalForSupabase = globalThis as unknown as {
  __osSupabase?: SupabaseClient;
};

export const supabase =
  globalForSupabase.__osSupabase ?? createSupabaseClient();

if (process.env.NODE_ENV !== "production") {
  globalForSupabase.__osSupabase = supabase;
}

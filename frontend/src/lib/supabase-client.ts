import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";

function requireAnyEnv(keys: string[]): { key: string; value: string } {
  for (const key of keys) {
    const v = process.env[key];
    if (typeof v === "string" && v.trim().length > 0) return { key, value: v };
  }
  throw new Error(`${keys.join(" / ")} is not set`);
}

const { value: supabaseUrl } = requireAnyEnv(["NEXT_PUBLIC_SUPABASE_URL"]);

// Preferred key name moving forward:
// - NEXT_SUPABASE_PUBLISHABLE_KEY (user requested)
// Backwards-compatible fallbacks:
// - NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
// - NEXT_PUBLIC_SUPABASE_ANON_KEY
//
// IMPORTANT: any key used in *client-side* code must be prefixed with NEXT_PUBLIC_
// to be available in the browser runtime.
const { value: supabasePublishableKey } = requireAnyEnv([
  "NEXT_SUPABASE_PUBLISHABLE_KEY",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
]);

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

import "server-only";

import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";

let cached: SupabaseClient | null = null;

function requireAnyEnv(keys: string[]): string {
  for (const key of keys) {
    const v = process.env[key];
    if (typeof v === "string" && v.trim().length > 0) return v;
  }
  throw new Error(`${keys.join(" / ")} is not set`);
}

export function getSupabaseServer(): SupabaseClient {
  if (cached) return cached;

  const supabaseUrl = requireAnyEnv(["NEXT_PUBLIC_SUPABASE_URL"]);

  // Prefer secret key for server-side writes; fall back to publishable keys for read-only.
  const supabaseKey = requireAnyEnv([
    "SUPABASE_SECRET_KEY",
    "SUPABASE_SERVICE_ROLE_KEY", // legacy
    "SUPABASE_SERVICE_KEY", // legacy
    // user-provided key name (server-side only)
    "NEXT_SUPABASE_PUBLISHABLE_KEY",
    // public fallbacks
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  ]);

  cached = createClient(supabaseUrl, supabaseKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
  return cached;
}

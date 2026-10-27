import "server-only";

import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Create a Supabase client for server-side use.
 * Uses the publishable key and keeps Row Level Security enabled.
 * When an accessToken is provided the client sets it as the Authorization
 * header so Supabase enforces RLS as that user.
 */
export function createServerClient(accessToken?: string): SupabaseClient {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();

  if (!supabaseUrl || !supabaseKey) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY must be set"
    );
  }

  return createClient(supabaseUrl, supabaseKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    ...(accessToken
      ? {
          global: {
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
          },
        }
      : {}),
  });
}

/**
 * Create a server-only client with the modern secret API key.
 * The secret key authenticates as the database service_role; it is not a JWT.
 * Bypasses RLS — use ONLY for server-to-server flows with no user JWT
 * (e.g. Stripe webhooks).
 */
export function createServiceRoleClient(fetcher?: typeof fetch): SupabaseClient {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const secretKey = process.env.SUPABASE_SECRET_KEY?.trim();

  if (!supabaseUrl || !secretKey) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY must be set"
    );
  }

  return createClient(supabaseUrl, secretKey, {
    ...(fetcher ? { global: { fetch: fetcher } } : {}),
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

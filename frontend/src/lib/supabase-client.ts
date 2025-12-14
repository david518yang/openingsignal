import { createClient } from '@supabase/supabase-js'
import type { SupabaseClient } from "@supabase/supabase-js"

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

function createSupabaseClient(): SupabaseClient {
  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      flowType: "pkce",
      detectSessionInUrl: true,
      persistSession: true,
      autoRefreshToken: true,
    },
  })
}

const globalForSupabase = globalThis as unknown as {
  __osSupabase?: SupabaseClient
}

export const supabase =
  globalForSupabase.__osSupabase ?? createSupabaseClient()

if (process.env.NODE_ENV !== "production") {
  globalForSupabase.__osSupabase = supabase
}

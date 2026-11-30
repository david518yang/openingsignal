import type { SupabaseClient } from "@supabase/supabase-js";

/*
 * One page load used to read the same profile row 4-6 times: the paid-status
 * hook (twice: on mount and on the first auth event), Mixpanel, and the CRM
 * check. Callers that start within a few seconds of each other now share one
 * request. Writers and realtime updates pass `fresh` to skip the share.
 */

/** Every plan field a startup reader needs, read once. */
export const SHARED_PROFILE_SELECT =
  "tier, team_id, billing_cycle, subscription_status, subscription_cancel_at, enrichment_tier";

export type SharedProfileRow = {
  tier: string | null;
  team_id: string | null;
  billing_cycle: string | null;
  subscription_status: string | null;
  subscription_cancel_at: string | null;
  enrichment_tier: string | null;
};

type ProfileResult = { data: SharedProfileRow | null; error: { message: string; code?: string } | null };

// Long enough to cover one page start, short enough that a later read
// (token refresh, return to the tab) sees a changed plan.
const SHARE_WINDOW_MS = 5_000;

type Entry<T> = { promise: Promise<T>; startedAt: number };

const profileReads = new Map<string, Entry<ProfileResult>>();
const enrichmentCountReads = new Map<string, Entry<number>>();

function shared<T>(
  cache: Map<string, Entry<T>>,
  key: string,
  fresh: boolean,
  load: () => Promise<T>
): Promise<T> {
  const now = Date.now();
  const entry = cache.get(key);

  if (!fresh && entry && now - entry.startedAt < SHARE_WINDOW_MS) return entry.promise;
  const promise = load();
  cache.set(key, { promise, startedAt: now });
  // A failed read is not shared with later callers.
  promise.catch(() => {
    if (cache.get(key)?.promise === promise) cache.delete(key);
  });

  return promise;
}

export function readSharedProfile(
  supabase: SupabaseClient,
  userId: string,
  options: { fresh?: boolean } = {}
): Promise<ProfileResult> {
  return shared(profileReads, userId, Boolean(options.fresh), async () => {
    const { data, error } = await supabase
      .from("profiles")
      .select(SHARED_PROFILE_SELECT)
      .eq("user_id", userId)
      .maybeSingle();

    return {
      data: (data as SharedProfileRow | null) ?? null,
      error: error ? { message: error.message, code: error.code } : null,
    };
  });
}

/** This month's enrichment count (RPC); 0 when the read fails. */
export function readSharedMonthlyEnrichmentCount(
  supabase: SupabaseClient,
  userId: string,
  options: { fresh?: boolean } = {}
): Promise<number> {
  return shared(enrichmentCountReads, userId, Boolean(options.fresh), async () => {
    const { data, error } = await supabase.rpc("get_monthly_enrichment_count", {
      p_user_id: userId,
    });

    if (error) {
      console.error("Error fetching enrichment count:", error);

      return 0;
    }

    return Number(data ?? 0);
  });
}

/** Test seam. */
export function resetSharedProfileReads(): void {
  profileReads.clear();
  enrichmentCountReads.clear();
}

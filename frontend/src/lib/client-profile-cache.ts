"use client";

import type { Session } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";

export type CachedClientProfile = {
  user_id: string;
  tier: string | null;
  team_id: string | null;
  zipcodes: string[] | null;
  industry: string | null;
  billing_cycle: "monthly" | "annual" | null;
  subscription_status: string | null;
  subscription_cancel_at: string | null;
  map_access_granted_at: string | null;
  utm_source: string | null;
  unlimited_zipcodes: boolean | null;
  total_zips: number | null;
  enrichment_tier: string | null;
  demo_completed: boolean | null;
};

export const SHARED_PROFILE_CORE_SELECT =
  "tier, team_id, zipcodes, industry, subscription_status, subscription_cancel_at, map_access_granted_at, utm_source, unlimited_zipcodes, total_zips, enrichment_tier, demo_completed";

export const SHARED_PROFILE_SELECT =
  "tier, team_id, zipcodes, industry, subscription_status, subscription_cancel_at, map_access_granted_at, utm_source, unlimited_zipcodes, total_zips, enrichment_tier, demo_completed, billing_cycle";

const PROFILE_TTL_MS = 30_000;

const profileCache = new Map<
  string,
  { data: CachedClientProfile | null; at: number; hasBillingCycle: boolean }
>();

const inflightProfiles = new Map<string, Promise<CachedClientProfile | null>>();
let billingCycleColumnSupported = true;

const LOOKUP_COUNT_TTL_MS = 30_000;
const lookupCountCache = new Map<string, { count: number; at: number }>();
const inflightLookupCounts = new Map<string, Promise<number>>();

/** Fast synchronous check for whether the browser might have a Supabase session,
 *  avoiding eagerly loading `@supabase/supabase-js` on cold anonymous marketing views. */
export function hasStoredSupabaseSession(): boolean {
  if (typeof window === "undefined") return false;

  try {
    const search = window.location.search;
    const hash = window.location.hash;

    if (
      search.includes("code=") ||
      hash.includes("access_token=") ||
      hash.includes("refresh_token=")
    ) {
      return true;
    }

    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);

      if (key && key.startsWith("sb-") && key.endsWith("-auth-token")) {
        const val = window.localStorage.getItem(key);

        if (val && val.length > 2) return true;
      }
    }
  } catch {
    return true;
  }

  return false;
}

/** Single-flight shared `profiles` read so MixpanelProvider, CrmSessionProvider,
 *  RestaurantMapGuard, usePaidStatus, and SettingsPanel don't fire 6-7 duplicate
 *  `GET /rest/v1/profiles` requests on mount. */
export async function getSharedClientProfile(
  supabase: SupabaseClient,
  userId: string,
  options?: { force?: boolean; includeBillingCycle?: boolean }
): Promise<CachedClientProfile | null> {
  const wantBillingCycle = Boolean(options?.includeBillingCycle && billingCycleColumnSupported);

  if (!options?.force) {
    const cached = profileCache.get(userId);

    if (
      cached &&
      Date.now() - cached.at < PROFILE_TTL_MS &&
      (!wantBillingCycle || cached.hasBillingCycle)
    ) {
      return cached.data;
    }

    const pendingKey = wantBillingCycle ? `${userId}:billing` : userId;
    const pending = inflightProfiles.get(pendingKey) ?? (!wantBillingCycle ? inflightProfiles.get(`${userId}:billing`) : undefined);

    if (pending) return pending;
  }

  const pendingKey = wantBillingCycle ? `${userId}:billing` : userId;

  const selectColumns = wantBillingCycle
    ? SHARED_PROFILE_SELECT
    : SHARED_PROFILE_CORE_SELECT;

  const req = Promise.resolve(
    supabase
      .from("profiles")
      .select(selectColumns)
      .eq("user_id", userId)
      .maybeSingle()
  )
    .then(({ data, error }) => {
      if (error) {
        if (wantBillingCycle) {
          billingCycleColumnSupported = false;
        }

        // Fallback if optional columns aren't in an older schema
        return Promise.resolve(
          supabase
            .from("profiles")
            .select(
              "tier, team_id, zipcodes, industry, subscription_status, subscription_cancel_at, map_access_granted_at, utm_source, unlimited_zipcodes, total_zips, enrichment_tier"
            )
            .eq("user_id", userId)
            .maybeSingle()
        ).then(({ data: fallbackData, error: fallbackError }) => {
          if (fallbackError) throw fallbackError;

          const result = fallbackData
            ? ({
                user_id: userId,
                billing_cycle: null,
                demo_completed: null,
                ...(fallbackData as Record<string, unknown>),
              } as CachedClientProfile)
            : null;

          profileCache.set(userId, { data: result, at: Date.now(), hasBillingCycle: false });

          return result;
        });
      }

      const result = data
        ? ({
            user_id: userId,
            billing_cycle: null,
            ...(data as unknown as Record<string, unknown>),
          } as CachedClientProfile)
        : null;

      profileCache.set(userId, {
        data: result,
        at: Date.now(),
        hasBillingCycle: wantBillingCycle,
      });

      return result;
    })
    .finally(() => {
      inflightProfiles.delete(pendingKey);
    });

  inflightProfiles.set(pendingKey, req);

  return req;
}

export function seedSharedClientProfile(
  userId: string,
  patch: Partial<CachedClientProfile>
): void {
  const existingEntry = profileCache.get(userId);
  const existing = existingEntry?.data;

  const merged: CachedClientProfile = {
    user_id: userId,
    tier: null,
    team_id: null,
    zipcodes: null,
    industry: null,
    billing_cycle: null,
    subscription_status: null,
    subscription_cancel_at: null,
    map_access_granted_at: null,
    utm_source: null,
    unlimited_zipcodes: null,
    total_zips: null,
    enrichment_tier: null,
    demo_completed: null,
    ...existing,
    ...patch,
  };

  profileCache.set(userId, {
    data: merged,
    at: Date.now(),
    hasBillingCycle: Boolean(existingEntry?.hasBillingCycle || "billing_cycle" in patch),
  });
}

export function invalidateSharedClientProfile(userId?: string): void {
  if (userId) {
    profileCache.delete(userId);
    lookupCountCache.delete(userId);
  } else {
    profileCache.clear();
    lookupCountCache.clear();
  }
}

export async function getSharedMonthlyLookupCount(
  supabase: SupabaseClient,
  userId: string,
  options?: { force?: boolean }
): Promise<number> {
  if (!options?.force) {
    const cached = lookupCountCache.get(userId);

    if (cached && Date.now() - cached.at < LOOKUP_COUNT_TTL_MS) {
      return cached.count;
    }

    const pending = inflightLookupCounts.get(userId);

    if (pending) return pending;
  }

  const req = Promise.resolve(
    supabase.rpc("get_monthly_enrichment_count", { p_user_id: userId })
  )
    .then(({ data, error }) => {
      if (error) {
        console.error("Error fetching enrichment count:", error);

        return 0;
      }

      const count = Number(data ?? 0);
      lookupCountCache.set(userId, { count, at: Date.now() });

      return count;
    })
    .finally(() => {
      inflightLookupCounts.delete(userId);
    });

  inflightLookupCounts.set(userId, req);

  return req;
}

export type SharedSession = Session | null;

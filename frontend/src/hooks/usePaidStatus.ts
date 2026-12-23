"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import type { User } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  getSharedClientProfile,
  getSharedMonthlyLookupCount,
  hasStoredSupabaseSession,
  invalidateSharedClientProfile,
  seedSharedClientProfile,
} from "@/lib/client-profile-cache";
import {
  hasDirectCurrentPlanAccess,
  hasUnlimitedEnrichmentTier,
  normalizePlanValue,
} from "@/lib/plan-access";
import { monthlyEnrichmentLimit, parsePlanTier, type PlanTier } from "@/lib/plan-limits";
import {
  applyViewAsTier,
  readViewAsTier,
  VIEW_AS_CHANGE_EVENT,
  VIEW_AS_STORAGE_KEY,
  type ViewAsTier,
} from "@/lib/view-as-tier";

export interface TeamInfo {
  id: string;
  name: string;
  isOwner: boolean;
  seatCount: number;
  seatsUsed: number;
  seatsAvailable: number;
  inviteUrl?: string;
  ownerUsesSeat: boolean;
  members?: Array<{
    user_id: string;
    email: string;
    created_at: string;
  }>;
}

type Tier = PlanTier | null;

function normalizeTier(value: unknown): Tier {
  return parsePlanTier(normalizePlanValue(value));
}

function resolveEffectiveTier(tier: Tier, hasTeam: boolean): Tier {
  if (hasTeam) return "team";

  return tier;
}

export function usePaidStatus(options?: {
  subscribeRealtime?: boolean;
  includeBillingCycle?: boolean;
  includeTeamInfo?: boolean;
  includeLookupCount?: boolean;
}) {
  const subscribeRealtime = options?.subscribeRealtime ?? true;
  const includeBillingCycle = options?.includeBillingCycle ?? false;
  const includeTeamInfo = options?.includeTeamInfo ?? true;
  const includeLookupCount = options?.includeLookupCount ?? true;
  const [isPaid, setIsPaid] = useState(false);
  const [accountTier, setUserTier] = useState<Tier>(null);
  // From the profile tier itself: team membership overrides userTier to "team".
  const [isAccountAdmin, setIsAdmin] = useState(false);
  // Admin "view as" (Settings): what this browser shows. The server still
  // sees an admin.
  const [viewAsTier, setViewAsTier] = useState<ViewAsTier | null>(null);
  const viewingAs = isAccountAdmin && viewAsTier !== null && viewAsTier !== "admin";
  const userTier = viewingAs ? applyViewAsTier("admin", viewAsTier) : accountTier;
  const isAdmin = viewingAs ? false : isAccountAdmin;
  const [isLoaded, setIsLoaded] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [teamInfo, setTeamInfo] = useState<TeamInfo | null>(null);

  const [billingCycle, setBillingCycle] = useState<"monthly" | "annual" | null>(
    null
  );

  const [subscriptionStatus, setSubscriptionStatus] = useState<string | null>(
    null
  );

  const [lookupCount, setLookupCount] = useState(0);
  const [unlimitedEnrichments, setUnlimitedEnrichments] = useState(false);
  const lastCheckedUserRef = useRef<string | null>(null);

  useEffect(() => {
    const sync = () => setViewAsTier(readViewAsTier());

    const onStorage = (event: StorageEvent) => {
      if (event.key === VIEW_AS_STORAGE_KEY) sync();
    };

    sync();
    window.addEventListener(VIEW_AS_CHANGE_EVENT, sync);
    window.addEventListener("storage", onStorage);

    return () => {
      window.removeEventListener(VIEW_AS_CHANGE_EVENT, sync);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  // Same caps as the enrich route (plan-limits.ts). userTier is already
  // "team" for team members.
  const lookupLimit = monthlyEnrichmentLimit(userTier, {
    unlimited: unlimitedEnrichments && !viewingAs,
  });

  const lookupLimitReached = lookupCount >= lookupLimit;

  const fetchTeamInfo = useCallback(async (accessToken: string) => {
    try {
      const response = await fetch("/api/teams", {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setTeamInfo(data.team);
      } else {
        setTeamInfo(null);
      }
    } catch (error) {
      console.error("Error fetching team info:", error);
      setTeamInfo(null);
    }
  }, []);

  useEffect(() => {
    // Avoid loading @supabase/supabase-js on cold anonymous marketing visits (e.g. /pricing).
    if (!hasStoredSupabaseSession()) {
      setIsLoaded(true);

      return;
    }

    let cancelled = false;
    let unsubscribe: (() => void) | null = null;

    const resetSignedOut = () => {
      lastCheckedUserRef.current = null;
      setUser(null);
      setUserId(null);
      setIsPaid(false);
      setUserTier(null);
      setIsAdmin(false);
      setTeamInfo(null);
      setBillingCycle(null);
      setSubscriptionStatus(null);
      setLookupCount(0);
      setUnlimitedEnrichments(false);
      setIsLoaded(true);
    };

    const loadForSession = async (
      supabase: SupabaseClient,
      session: { user: User; access_token: string } | null,
      force = false
    ) => {
      if (cancelled) return;

      if (!session) {
        resetSignedOut();

        return;
      }

      // Deduplicate mount `getSession()` + immediate `INITIAL_SESSION` event.
      if (!force && lastCheckedUserRef.current === session.user.id) {
        setIsLoaded(true);

        return;
      }

      lastCheckedUserRef.current = session.user.id;

      try {
        setUser(session.user);
        setUserId(session.user.id);

        const [profile, lookupCount_] = await Promise.all([
          getSharedClientProfile(supabase, session.user.id, {
            force,
            includeBillingCycle,
          }),
          includeLookupCount
            ? getSharedMonthlyLookupCount(supabase, session.user.id, { force })
            : Promise.resolve(0),
        ]);

        if (cancelled) return;

        if (!profile) {
          setUserTier(null);
          setIsAdmin(false);
          setBillingCycle(null);
          setSubscriptionStatus(null);
          setLookupCount(0);
          setUnlimitedEnrichments(false);
          setIsPaid(false);
          setTeamInfo(null);

          return;
        }

        const tier = normalizeTier(profile.tier);
        const hasTeam = !!profile.team_id;
        const effectiveTier = resolveEffectiveTier(tier, hasTeam);
        setUserTier(effectiveTier);
        setIsAdmin(tier === "admin");
        setBillingCycle(profile.billing_cycle ?? null);
        setSubscriptionStatus(profile.subscription_status ?? null);

        if (includeLookupCount) {
          setLookupCount(lookupCount_);
        }

        setUnlimitedEnrichments(hasUnlimitedEnrichmentTier(profile.enrichment_tier));
        setIsPaid(hasDirectCurrentPlanAccess(profile));

        if (includeTeamInfo && effectiveTier === "team") {
          await fetchTeamInfo(session.access_token);
        } else {
          setTeamInfo(null);
        }
      } catch (error) {
        console.error("Error checking paid status:", error);
      } finally {
        if (!cancelled) setIsLoaded(true);
      }
    };

    void import("@/lib/supabase-client").then(({ getSupabaseClient }) => {
      if (cancelled) return;
      const supabase = getSupabaseClient();

      if (!supabase) {
        setIsLoaded(true);

        return;
      }

      void supabase.auth.getSession().then(({ data: { session } }) => {
        void loadForSession(supabase, session, false);
      });

      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((event, session) => {
        if (event === "INITIAL_SESSION") {
          void loadForSession(supabase, session, false);

          return;
        }

        if (event === "SIGNED_OUT") {
          invalidateSharedClientProfile();
          resetSignedOut();

          return;
        }

        if (event === "SIGNED_IN" || event === "USER_UPDATED") {
          void loadForSession(supabase, session, false);
        }
      });

      unsubscribe = () => subscription?.unsubscribe();
    });

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [fetchTeamInfo, includeBillingCycle, includeTeamInfo, includeLookupCount]);

  useEffect(() => {
    if (!subscribeRealtime || !userId) return;

    let cancelled = false;
    let cleanupChannel: (() => void) | null = null;

    void import("@/lib/supabase-client").then(({ getSupabaseClient }) => {
      if (cancelled) return;
      const supabase = getSupabaseClient();

      if (!supabase) return;

      // Distinct channel name so we never collide with RestaurantMapGuard's `profiles:${userId}` channel.
      const channel = supabase
        .channel(`profiles:paid-status:${userId}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "profiles",
            filter: `user_id=eq.${userId}`,
          },
          async (payload: { new?: Record<string, unknown> }) => {
            const tier = normalizeTier(payload.new?.tier);
            const hasTeam = !!payload.new?.team_id;
            const effectiveTier = resolveEffectiveTier(tier, hasTeam);
            seedSharedClientProfile(userId, {
              tier,
              team_id: (payload.new?.team_id as string | null) ?? null,
              billing_cycle:
                (payload.new?.billing_cycle as "monthly" | "annual" | null) ?? null,
              subscription_status:
                (payload.new?.subscription_status as string | null) ?? null,
              subscription_cancel_at:
                (payload.new?.subscription_cancel_at as string | null) ?? null,
              enrichment_tier:
                (payload.new?.enrichment_tier as string | null) ?? null,
            });
            setUserTier(effectiveTier);
            setIsAdmin(tier === "admin");
            setBillingCycle(
              (payload.new?.billing_cycle as "monthly" | "annual" | null) ?? null
            );
            setSubscriptionStatus(
              (payload.new?.subscription_status as string | null) ?? null
            );
            setUnlimitedEnrichments(
              hasUnlimitedEnrichmentTier(payload.new?.enrichment_tier)
            );
            setIsPaid(
              hasDirectCurrentPlanAccess({
                tier,
                subscription_status:
                  (payload.new?.subscription_status as string | null) ?? null,
                subscription_cancel_at:
                  (payload.new?.subscription_cancel_at as string | null) ?? null,
              })
            );

            // Read the cache column for optimistic display; source of truth is the RPC
            const rawCount =
              Number(payload.new?.monthly_enrichment_count ?? 0) || 0;

            setLookupCount(rawCount);

            const {
              data: { session },
            } = await supabase.auth.getSession();

            if (includeTeamInfo && session && effectiveTier === "team") {
              await fetchTeamInfo(session.access_token);
            } else {
              setTeamInfo(null);
            }
          }
        )
        .subscribe();

      cleanupChannel = () => {
        void channel.unsubscribe();
      };
    });

    return () => {
      cancelled = true;
      cleanupChannel?.();
    };
  }, [subscribeRealtime, userId, fetchTeamInfo, includeTeamInfo]);

  const refreshTeamInfo = useCallback(async () => {
    const { getSupabaseClient } = await import("@/lib/supabase-client");
    const supabase = getSupabaseClient();

    if (!supabase) return;

    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (session) {
      await fetchTeamInfo(session.access_token);
    }
  }, [fetchTeamInfo]);

  const refreshLookupCount = useCallback(async () => {
    if (!userId) return;
    const { getSupabaseClient } = await import("@/lib/supabase-client");
    const supabase = getSupabaseClient();

    if (!supabase) return;

    const count = await getSharedMonthlyLookupCount(supabase, userId, { force: true });
    setLookupCount(count);
  }, [userId]);

  return {
    isPaid,
    userTier,
    isAdmin,
    /** The account itself is admin, whatever tier it is viewing as. */
    isAccountAdmin,
    viewAsTier,
    isLoaded,
    user,
    billingCycle,
    subscriptionStatus,
    teamInfo,
    refreshTeamInfo,
    lookupCount,
    setLookupCount,
    lookupLimit,
    lookupLimitReached,
    refreshLookupCount,
  };
}

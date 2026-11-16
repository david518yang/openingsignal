"use client";

import { useEffect, useState, useCallback } from "react";
import type { User } from "@supabase/supabase-js";
import { getSupabaseClient } from "@/lib/supabase-client";
import {
  hasCurrentPlanAccess,
  hasUnlimitedEnrichmentTier,
  normalizePlanValue,
} from "@/lib/plan-access";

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

type Tier = "basic" | "pro" | "max" | "team" | "trial" | "admin" | "free" | null;

type ProfilePlanOnly = {
  tier: Tier;
  team_id: string | null;
  billing_cycle: "monthly" | "annual" | null;
  subscription_status: string | null;
  subscription_cancel_at: string | null;
  enrichment_tier: string | null;
};

function normalizeTier(value: unknown): Tier {
  const normalized = normalizePlanValue(value);
  if (
    normalized === "basic" ||
    normalized === "pro" ||
    normalized === "max" ||
    normalized === "team" ||
    normalized === "trial" ||
    normalized === "admin" ||
    normalized === "free"
  ) {
    return normalized;
  }
  return null;
}

function resolveEffectiveTier(tier: Tier, hasTeam: boolean): Tier {
  if (hasTeam) return "team";
  return tier;
}

async function fetchProfilePlanOnly(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
  userId: string
): Promise<ProfilePlanOnly | null> {
  const response = await supabase
    .from("profiles")
    .select(
      "tier, team_id, billing_cycle, subscription_status, subscription_cancel_at, enrichment_tier"
    )
    .eq("user_id", userId)
    .maybeSingle();

  if (!response.error && response.data) {
    return {
      tier: normalizeTier(response.data.tier),
      team_id: (response.data.team_id as string | null) ?? null,
      billing_cycle: (response.data.billing_cycle as "monthly" | "annual" | null) ?? null,
      subscription_status: (response.data.subscription_status as string | null) ?? null,
      subscription_cancel_at: (response.data.subscription_cancel_at as string | null) ?? null,
      enrichment_tier: (response.data.enrichment_tier as string | null) ?? null,
    };
  }

  return null;
}

/**
 * Get the current month's enrichment count from user_contact_enrichments (source of truth).
 * Uses a Postgres RPC that counts rows created in the current UTC month.
 */
async function fetchLookupCount(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
  userId: string
): Promise<number> {
  const { data, error } = await supabase.rpc("get_monthly_enrichment_count", {
    p_user_id: userId,
  });
  if (error) {
    console.error("Error fetching enrichment count:", error);
    return 0;
  }
  return Number(data ?? 0);
}

export function usePaidStatus() {
  const [isPaid, setIsPaid] = useState(false);
  const [userTier, setUserTier] = useState<Tier>(null);
  // From the profile tier itself: team membership overrides userTier to "team".
  const [isAdmin, setIsAdmin] = useState(false);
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
  const lookupLimit = unlimitedEnrichments
    ? Infinity
    : userTier === "free" || userTier === null
      ? 5
      : userTier === "admin"
        ? Infinity
      : userTier === "max"
        ? 30
      : userTier === "team"
        ? 15
        : 10;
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
    const checkPaidStatus = async () => {
      try {
        const supabase = getSupabaseClient();
        if (!supabase) {
          setIsLoaded(true);
          return;
        }

        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session) {
          setIsLoaded(true);
          return;
        }

        setUser(session.user);
        setUserId(session.user.id);

        const [profile, lookupCount_] = await Promise.all([
          fetchProfilePlanOnly(supabase, session.user.id),
          fetchLookupCount(supabase, session.user.id),
        ]);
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

        const tier = normalizeTier(profile?.tier);
        const hasTeam = !!profile?.team_id;
        const effectiveTier = resolveEffectiveTier(tier, hasTeam);
        setUserTier(effectiveTier);
        setIsAdmin(tier === "admin");
        setBillingCycle(profile?.billing_cycle ?? null);
        setSubscriptionStatus(profile?.subscription_status ?? null);
        setLookupCount(lookupCount_);
        setUnlimitedEnrichments(hasUnlimitedEnrichmentTier(profile.enrichment_tier));

        setIsPaid(hasCurrentPlanAccess(profile));

        if (effectiveTier === "team") {
          await fetchTeamInfo(session.access_token);
        } else {
          setTeamInfo(null);
        }
      } catch (error) {
        console.error("Error checking paid status:", error);
      } finally {
        setIsLoaded(true);
      }
    };

    checkPaidStatus();

    const supabase = getSupabaseClient();
    if (!supabase) return;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) {
        setUser(session.user);
        setUserId(session.user.id);
        checkPaidStatus();
      } else {
        setUser(null);
        setUserId(null);
        setIsPaid(false);
        setUserTier(null);
        setIsAdmin(false);
        setTeamInfo(null);
        setBillingCycle(null);
        setSubscriptionStatus(null);
        setUnlimitedEnrichments(false);
        setIsLoaded(true);
      }
    });

    return () => {
      subscription?.unsubscribe();
    };
  }, [fetchTeamInfo]);

  useEffect(() => {
    if (!userId) return;

    const supabase = getSupabaseClient();
    if (!supabase) return;

    const channel = supabase
      .channel(`profiles:${userId}`)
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
            hasCurrentPlanAccess({
              tier,
              team_id: (payload.new?.team_id as string | null) ?? null,
              subscription_status:
                (payload.new?.subscription_status as string | null) ?? null,
            })
          );

          // Read the cache column for optimistic display; source of truth is the RPC
          const rawCount =
            Number(payload.new?.monthly_enrichment_count ?? 0) || 0;
          setLookupCount(rawCount);

          const {
            data: { session },
          } = await supabase.auth.getSession();
          if (session && effectiveTier === "team") {
            await fetchTeamInfo(session.access_token);
          } else {
            setTeamInfo(null);
          }
        }
      )
      .subscribe();

    return () => {
      channel.unsubscribe();
    };
  }, [userId, fetchTeamInfo]);

  const refreshTeamInfo = useCallback(async () => {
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
    const supabase = getSupabaseClient();
    if (!supabase) return;

    const count = await fetchLookupCount(supabase, userId);
    setLookupCount(count);
  }, [userId]);

  return {
    isPaid,
    userTier,
    isAdmin,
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

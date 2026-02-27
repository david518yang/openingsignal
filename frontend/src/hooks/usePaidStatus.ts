"use client";

import { useEffect, useState, useCallback } from "react";
import type { User } from "@supabase/supabase-js";
import { getSupabaseClient } from "@/lib/supabase-client";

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

type Tier = "basic" | "pro" | "team" | "trial" | "free" | null;

type ProfileWithLookupCount = {
  tier: Tier;
  team_id: string | null;
  billing_cycle: "monthly" | "annual" | null;
  subscription_status: string | null;
  lookup_count: number;
  usage_month: string | null;
};

function normalizeTier(value: unknown): Tier {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();
  if (
    normalized === "basic" ||
    normalized === "pro" ||
    normalized === "team" ||
    normalized === "trial" ||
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

function isPaidTier(tier: Tier): boolean {
  return (
    tier === "basic" ||
    tier === "pro" ||
    tier === "team" ||
    tier === "trial"
  );
}

function isMissingColumnError(error: unknown, columnName: string): boolean {
  const message =
    error && typeof error === "object" && "message" in error
      ? String((error as { message?: unknown }).message || "")
      : "";
  return message.includes(columnName) && message.includes("schema cache");
}

function activeMonthStartUTC(): string {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}-01`;
}

function monthKey(value: string | null | undefined): string | null {
  if (!value || value.length < 7) return null;
  return value.slice(0, 7);
}

function toMonthlyCount(count: number, usageMonth: string | null): number {
  if (!usageMonth) return count;
  return monthKey(usageMonth) === monthKey(activeMonthStartUTC()) ? count : 0;
}

async function fetchProfileWithLookupCount(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
  userId: string
): Promise<ProfileWithLookupCount | null> {
  const primary = await supabase
    .from("profiles")
    .select(
      "tier, team_id, billing_cycle, subscription_status, pdl_enrichment_count, enrichment_usage_month"
    )
    .eq("user_id", userId)
    .single();

  if (!primary.error && primary.data) {
    return {
      tier: normalizeTier(primary.data.tier),
      team_id: (primary.data.team_id as string | null) ?? null,
      billing_cycle: (primary.data.billing_cycle as "monthly" | "annual" | null) ?? null,
      subscription_status: (primary.data.subscription_status as string | null) ?? null,
      lookup_count: Number(primary.data.pdl_enrichment_count ?? 0) || 0,
      usage_month:
        typeof primary.data.enrichment_usage_month === "string"
          ? primary.data.enrichment_usage_month
          : null,
    };
  }

  const fallbackToLegacy =
    isMissingColumnError(primary.error, "pdl_enrichment_count") ||
    isMissingColumnError(primary.error, "enrichment_usage_month");

  if (!fallbackToLegacy) {
    console.error("Error loading profile with PDL count:", primary.error);
    return null;
  }

  const legacy = await supabase
    .from("profiles")
    .select(
      "tier, team_id, billing_cycle, subscription_status, searchbug_lookup_count, enrichment_usage_month"
    )
    .eq("user_id", userId)
    .single();

  if (!legacy.error && legacy.data) {
    return {
      tier: normalizeTier(legacy.data.tier),
      team_id: (legacy.data.team_id as string | null) ?? null,
      billing_cycle: (legacy.data.billing_cycle as "monthly" | "annual" | null) ?? null,
      subscription_status: (legacy.data.subscription_status as string | null) ?? null,
      lookup_count: Number(legacy.data.searchbug_lookup_count ?? 0) || 0,
      usage_month:
        typeof legacy.data.enrichment_usage_month === "string"
          ? legacy.data.enrichment_usage_month
          : null,
    };
  }

  if (isMissingColumnError(legacy.error, "enrichment_usage_month")) {
    const noMonth = await supabase
      .from("profiles")
      .select("tier, team_id, billing_cycle, subscription_status, searchbug_lookup_count")
      .eq("user_id", userId)
      .single();

    if (!noMonth.error && noMonth.data) {
      return {
        tier: normalizeTier(noMonth.data.tier),
        team_id: (noMonth.data.team_id as string | null) ?? null,
        billing_cycle: (noMonth.data.billing_cycle as "monthly" | "annual" | null) ?? null,
        subscription_status: (noMonth.data.subscription_status as string | null) ?? null,
        lookup_count: Number(noMonth.data.searchbug_lookup_count ?? 0) || 0,
        usage_month: null,
      };
    }
  }

  console.error("Error loading profile with legacy lookup count:", legacy.error);
  return null;
}

async function fetchLookupCountOnly(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
  userId: string
): Promise<{ count: number; usageMonth: string | null }> {
  const primary = await supabase
    .from("profiles")
    .select("pdl_enrichment_count, enrichment_usage_month")
    .eq("user_id", userId)
    .single();

  if (!primary.error && primary.data) {
    return {
      count: Number(primary.data.pdl_enrichment_count ?? 0) || 0,
      usageMonth:
        typeof primary.data.enrichment_usage_month === "string"
          ? primary.data.enrichment_usage_month
          : null,
    };
  }

  const fallbackToLegacy =
    isMissingColumnError(primary.error, "pdl_enrichment_count") ||
    isMissingColumnError(primary.error, "enrichment_usage_month");
  if (!fallbackToLegacy) {
    console.error("Error refreshing PDL lookup count:", primary.error);
    return { count: 0, usageMonth: null };
  }

  const legacy = await supabase
    .from("profiles")
    .select("searchbug_lookup_count, enrichment_usage_month")
    .eq("user_id", userId)
    .single();

  if (!legacy.error && legacy.data) {
    return {
      count: Number(legacy.data.searchbug_lookup_count ?? 0) || 0,
      usageMonth:
        typeof legacy.data.enrichment_usage_month === "string"
          ? legacy.data.enrichment_usage_month
          : null,
    };
  }

  if (isMissingColumnError(legacy.error, "enrichment_usage_month")) {
    const noMonth = await supabase
      .from("profiles")
      .select("searchbug_lookup_count")
      .eq("user_id", userId)
      .single();
    if (!noMonth.error && noMonth.data) {
      return {
        count: Number(noMonth.data.searchbug_lookup_count ?? 0) || 0,
        usageMonth: null,
      };
    }
  }

  console.error("Error refreshing legacy lookup count:", legacy.error);
  return { count: 0, usageMonth: null };
}

export function usePaidStatus() {
  const [isPaid, setIsPaid] = useState(false);
  const [userTier, setUserTier] = useState<Tier>(null);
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
  const lookupLimit = 10;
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

        const profile = await fetchProfileWithLookupCount(supabase, session.user.id);
        const tier = normalizeTier(profile?.tier);
        const hasTeam = !!profile?.team_id;
        const effectiveTier = resolveEffectiveTier(tier, hasTeam);
        setUserTier(effectiveTier);
        setBillingCycle(profile?.billing_cycle ?? null);
        setSubscriptionStatus(profile?.subscription_status ?? null);
        setLookupCount(toMonthlyCount(profile?.lookup_count ?? 0, profile?.usage_month ?? null));

        setIsPaid(isPaidTier(effectiveTier));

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
        setTeamInfo(null);
        setBillingCycle(null);
        setSubscriptionStatus(null);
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
          setBillingCycle(
            (payload.new?.billing_cycle as "monthly" | "annual" | null) ?? null
          );
          setSubscriptionStatus(
            (payload.new?.subscription_status as string | null) ?? null
          );
          setIsPaid(isPaidTier(effectiveTier));

          const rawCount =
            Number(
              payload.new?.pdl_enrichment_count ?? payload.new?.searchbug_lookup_count ?? 0
            ) || 0;
          const usageMonth =
            typeof payload.new?.enrichment_usage_month === "string"
              ? payload.new.enrichment_usage_month
              : null;
          setLookupCount(toMonthlyCount(rawCount, usageMonth));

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

    const value = await fetchLookupCountOnly(supabase, userId);
    setLookupCount(toMonthlyCount(value.count, value.usageMonth));
  }, [userId]);

  return {
    isPaid,
    userTier,
    isLoaded,
    user,
    billingCycle,
    subscriptionStatus,
    teamInfo,
    refreshTeamInfo,
    lookupCount,
    lookupLimit,
    lookupLimitReached,
    refreshLookupCount,
  };
}

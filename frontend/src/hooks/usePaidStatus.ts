"use client";

import { useEffect, useState, useCallback } from "react";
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

export function usePaidStatus() {
  const [isPaid, setIsPaid] = useState(false);
  const [userTier, setUserTier] = useState<"basic" | "pro" | "team" | "trial" | "free" | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [user, setUser] = useState<any>(null);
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

        // Get user profile to check tier status and team_id
        const { data: profile } = await supabase
          .from("profiles")
          .select("tier, team_id, billing_cycle, subscription_status, searchbug_lookup_count")
          .eq("user_id", session.user.id)
          .single();

        const tier = profile?.tier as "basic" | "pro" | "team" | "trial" | "free" | null;
        const hasTeam = !!profile?.team_id;
        setUserTier(tier ?? (hasTeam ? "team" : null));
        setBillingCycle(
          (profile?.billing_cycle as "monthly" | "annual" | null) ?? null
        );
        setSubscriptionStatus((profile?.subscription_status as string | null) ?? null);
        setLookupCount(profile?.searchbug_lookup_count ?? 0);

        // User has paid access if:
        // 1. They have basic tier (basic subscriber)
        // 2. They have pro tier (individual subscriber)
        // 3. They have team tier (team owner)
        // 4. They have trial tier (new user trial)
        // 5. They have a team_id (team member via invite)
        setIsPaid(tier === "basic" || tier === "pro" || tier === "team" || tier === "trial" || hasTeam);

        // Fetch team info if user has team access
        if (tier === "team" || hasTeam) {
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

    // Listen for auth changes
    const supabase = getSupabaseClient();
    if (!supabase) return;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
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

  // Subscribe to real-time updates on profiles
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
        async (payload: any) => {
          console.log("Real-time update received:", payload);
          const tier = payload.new?.tier as "basic" | "pro" | "team" | "trial" | "free" | null;
          const hasTeam = !!payload.new?.team_id;
          setUserTier(tier ?? (hasTeam ? "team" : null));
          setBillingCycle(
            (payload.new?.billing_cycle as "monthly" | "annual" | null) ?? null
          );
          setSubscriptionStatus(
            (payload.new?.subscription_status as string | null) ?? null
          );
          setIsPaid(tier === "basic" || tier === "pro" || tier === "team" || tier === "trial" || hasTeam);
          setLookupCount(payload.new?.searchbug_lookup_count ?? 0);

          // Refresh team info on profile change
          const {
            data: { session },
          } = await supabase.auth.getSession();
          if (session && (tier === "team" || hasTeam)) {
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

  // Function to manually refresh team info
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

  // Function to manually refresh lookup count
  const refreshLookupCount = useCallback(async () => {
    if (!userId) return;
    const supabase = getSupabaseClient();
    if (!supabase) return;

    const { data } = await supabase
      .from("profiles")
      .select("searchbug_lookup_count")
      .eq("user_id", userId)
      .single();

    if (data) {
      setLookupCount(data.searchbug_lookup_count ?? 0);
    }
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

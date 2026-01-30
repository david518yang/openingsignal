"use client";

import { useEffect, useState } from "react";
import { getSupabaseClient } from "@/lib/supabase-client";

export function usePaidStatus() {
  const [isPaid, setIsPaid] = useState(false);
  const [userTier, setUserTier] = useState<"pro" | "team" | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [userId, setUserId] = useState<string | null>(null);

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

        // Get user profile to check tier status
        const { data: profile } = await supabase
          .from("profiles")
          .select("tier")
          .eq("user_id", session.user.id)
          .single();

        const tier = profile?.tier as "pro" | "team" | null;
        setUserTier(tier);
        setIsPaid(tier === "pro" || tier === "team");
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
        setIsLoaded(true);
      }
    });

    return () => {
      subscription?.unsubscribe();
    };
  }, []);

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
        (payload: any) => {
          console.log("📡 Real-time update received:", payload);
          const tier = payload.new?.tier as "pro" | "team" | null;
          setUserTier(tier);
          setIsPaid(tier === "pro" || tier === "team");
        }
      )
      .subscribe();

    return () => {
      channel.unsubscribe();
    };
  }, [userId]);

  return {
    isPaid,
    userTier,
    isLoaded,
    user,
  };
}

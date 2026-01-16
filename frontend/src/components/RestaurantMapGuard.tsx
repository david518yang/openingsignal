"use client";

import { getSupabaseClient } from "@/lib/supabase-client";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import RestaurantLayout from "./RestaurantLayout";

export default function RestaurantMapGuard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const jobId = searchParams.get("jobId");
  const [isAccessGranted, setIsAccessGranted] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    const checkAccess = async () => {
      try {
        const supabase = getSupabaseClient();
        if (!supabase) {
          router.push("/sign-in");
          setIsLoading(false);
          return;
        }

        // Get current session
        const { data: { session } } = await supabase.auth.getSession();

        if (!session) {
          router.push("/sign-in");
          setIsLoading(false);
          return;
        }

        setUserId(session.user.id);

        // Get user data from profiles table
        const { data: profile, error } = await supabase
          .from("profiles")
          .select("tier, zipcodes")
          .eq("user_id", session.user.id)
          .single();

        if (error || !profile?.tier) {
          router.push("/paywall");
          setIsLoading(false);
          return;
        }

        // Check if user has zipcodes set - if not, redirect to onboarding
        if (!profile.zipcodes || profile.zipcodes.length === 0) {
          router.push("/territory/onboarding");
          setIsLoading(false);
          return;
        }

        setIsAccessGranted(true);
        setIsLoading(false);
      } catch (error) {
        console.error("Error checking access:", error);
        router.push("/paywall");
        setIsLoading(false);
      }
    };

    checkAccess();

    // Listen for auth changes
    const supabase = getSupabaseClient();
    if (!supabase) return;

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (!session) {
          router.push("/sign-in");
        }
      }
    );

    return () => {
      subscription?.unsubscribe();
    };
  }, [router]);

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
          const tier = payload.new?.tier;
          const zipcodes = payload.new?.zipcodes;

          if (!tier) {
            router.push("/paywall");
          } else if (!zipcodes || zipcodes.length === 0) {
            router.push("/territory/onboarding");
          } else {
            setIsAccessGranted(true);
          }
        }
      )
      .subscribe();

    return () => {
      channel.unsubscribe();
    };
  }, [userId, router]);

  if (isLoading) {
    return <div className="flex h-screen items-center justify-center">Loading...</div>;
  }

  if (!isAccessGranted) {
    return <div className="flex h-screen items-center justify-center">Checking access...</div>;
  }

  return <RestaurantLayout jobId={jobId || undefined} />;
}

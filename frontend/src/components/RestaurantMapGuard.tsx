"use client";

import { getSupabaseClient } from "@/lib/supabase-client";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useRef, useCallback } from "react";
import RestaurantLayout from "./RestaurantLayout";

// Timeout for Supabase operations (10 seconds)
const ACCESS_CHECK_TIMEOUT = 10000;

export default function RestaurantMapGuard() {
  const router = useRouter();
  const routerRef = useRef(router);
  const searchParams = useSearchParams();
  const jobId = searchParams.get("jobId");
  const [isAccessGranted, setIsAccessGranted] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const mountedRef = useRef(true);

  // Keep router ref updated
  useEffect(() => {
    routerRef.current = router;
  }, [router]);

  const checkAccess = useCallback(async () => {
    if (!mountedRef.current) return;

    setIsLoading(true);
    setLoadError(null);

    // Create timeout promise
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error("timeout")), ACCESS_CHECK_TIMEOUT);
    });

    try {
      const supabase = getSupabaseClient();
      if (!supabase) {
        routerRef.current.push("/sign-in");
        if (mountedRef.current) setIsLoading(false);
        return;
      }

      // Race between actual check and timeout
      type AccessResult =
        | { action: "redirect"; to: string }
        | { action: "grant"; userId: string };

      const result: AccessResult = await Promise.race([
        (async (): Promise<AccessResult> => {
          // Get current session
          const { data: { session } } = await supabase.auth.getSession();

          if (!session) {
            return { action: "redirect", to: "/sign-in" };
          }

          // Get user data from profiles table
          const { data: profile, error } = await supabase
            .from("profiles")
            .select("tier, zipcodes")
            .eq("user_id", session.user.id)
            .single();

          if (error) {
            console.error("Error fetching profile:", error);
            return { action: "redirect", to: "/pricing" };
          }

          // No profile or no tier set - need to upgrade
          if (!profile?.tier) {
            return { action: "redirect", to: "/pricing" };
          }

          // Free tier users need to upgrade to access the map
          if (profile.tier === "free") {
            return { action: "redirect", to: "/pricing" };
          }

          // Pro tier users without zipcodes need to set them up
          if (!profile.zipcodes || profile.zipcodes.length === 0) {
            return { action: "redirect", to: "/onboarding/territory" };
          }

          return { action: "grant", userId: session.user.id };
        })(),
        timeoutPromise,
      ]);

      if (!mountedRef.current) return;

      if (result.action === "redirect") {
        routerRef.current.push(result.to);
        setIsLoading(false);
      } else {
        setUserId(result.userId);
        setIsAccessGranted(true);
        setIsLoading(false);
      }
    } catch (error) {
      if (!mountedRef.current) return;

      if (error instanceof Error && error.message === "timeout") {
        console.error("Access check timed out");
        setLoadError("Connection timed out. Please check your internet connection.");
        setIsLoading(false);
      } else {
        console.error("Error checking access:", error);
        routerRef.current.push("/pricing");
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    checkAccess();

    // Listen for auth changes
    const supabase = getSupabaseClient();
    if (!supabase) return;

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (!session && mountedRef.current) {
          routerRef.current.push("/sign-in");
        }
      }
    );

    return () => {
      mountedRef.current = false;
      subscription?.unsubscribe();
    };
  }, [checkAccess]);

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
          if (!mountedRef.current) return;

          const tier = payload.new?.tier;
          const zipcodes = payload.new?.zipcodes;

          if (!tier) {
            routerRef.current.push("/pricing");
          } else if (!zipcodes || zipcodes.length === 0) {
            routerRef.current.push("/onboarding/territory");
          } else {
            setIsAccessGranted(true);
          }
        }
      )
      .subscribe();

    return () => {
      channel.unsubscribe();
    };
  }, [userId]); // Removed router dependency - using ref instead

  // Error state with retry
  if (loadError) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-center p-6">
          <p className="text-red-600 mb-4">{loadError}</p>
          <button
            onClick={() => checkAccess()}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-2" />
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  if (!isAccessGranted) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-2" />
          <p className="text-gray-600">Checking access...</p>
        </div>
      </div>
    );
  }

  return <RestaurantLayout jobId={jobId || undefined} />;
}

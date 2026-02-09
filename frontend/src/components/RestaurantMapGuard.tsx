"use client";

import { getSupabaseClient } from "@/lib/supabase-client";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useRef, useCallback } from "react";
import RestaurantLayout from "./RestaurantLayout";

// Timeout for Supabase operations (10 seconds)
const ACCESS_CHECK_TIMEOUT = 10000;

export function MapSkeleton() {
  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar skeleton */}
      <div className="hidden md:flex flex-col w-[380px] min-w-[340px] max-w-[420px] bg-white border-r border-gray-200">
        <div className="p-4 border-b border-gray-200 space-y-3">
          {/* App name placeholder */}
          <div className="h-6 w-36 bg-gray-200 rounded animate-pulse" />
          {/* Search bar placeholder */}
          <div className="h-10 w-full bg-gray-100 rounded-lg animate-pulse" />
          {/* Filter controls placeholder */}
          <div className="flex gap-2">
            <div className="h-9 flex-1 bg-gray-100 rounded animate-pulse" />
            <div className="h-9 flex-1 bg-gray-100 rounded animate-pulse" />
          </div>
          {/* Quick filter pills */}
          <div className="flex flex-wrap gap-1.5">
            {[72, 80, 64, 72, 80].map((w, i) => (
              <div key={i} className="h-7 rounded-full bg-gray-100 animate-pulse" style={{ width: w }} />
            ))}
          </div>
        </div>
        {/* Card placeholders */}
        <div className="flex-1 p-3 space-y-2 overflow-hidden">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="rounded-lg border border-gray-200 p-4 space-y-2 animate-pulse">
              <div className="h-4 w-3/4 bg-gray-200 rounded" />
              <div className="h-3 w-full bg-gray-100 rounded" />
              <div className="flex gap-2">
                <div className="h-3 w-16 bg-gray-100 rounded" />
                <div className="h-3 w-20 bg-gray-100 rounded" />
              </div>
            </div>
          ))}
        </div>
      </div>
      {/* Map area */}
      <div className="flex-1 flex items-center justify-center bg-gray-100">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-3" />
          <p className="text-gray-500 text-sm font-medium">Preparing your map...</p>
        </div>
      </div>
    </div>
  );
}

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

  if (isLoading || !isAccessGranted) {
    return <MapSkeleton />;
  }

  return <RestaurantLayout jobId={jobId || undefined} />;
}

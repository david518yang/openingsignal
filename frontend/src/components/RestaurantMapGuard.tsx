"use client";

import { getSupabaseClient } from "@/lib/supabase-client";
import {
  getSharedClientProfile,
  seedSharedClientProfile,
} from "@/lib/client-profile-cache";
import { getPostAuthRedirectResult } from "@/lib/onboarding-routing";
import { isNewsletterAdvocateTier } from "@/lib/plan-access";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useRef, useCallback } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { getLeadQueryClient, syncLeadCacheUser } from "@/lib/lead-query-cache";
import RestaurantLayout, { type MapProfileFields } from "./RestaurantLayout";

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
  const deepLinkId = searchParams.get("id");

  // Build the current full path (including query string) for post-login redirect
  const currentPath =
    "/restaurantmap" +
    (searchParams.toString() ? `?${searchParams.toString()}` : "");

  const currentPathRef = useRef(currentPath);
  currentPathRef.current = currentPath;

  const [isAccessGranted, setIsAccessGranted] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [mapProfile, setMapProfile] = useState<MapProfileFields | null>(null);
  const mountedRef = useRef(true);

  type ProfileRealtimePayload = {
    new: {
      tier?: string | null;
      team_id?: string | null;
      industry?: unknown;
      zipcodes?: unknown;
      subscription_status?: string | null;
      subscription_cancel_at?: string | null;
      map_access_granted_at?: string | null;
      utm_source?: string | null;
    } | null;
  };

  // Keep router ref updated
  useEffect(() => {
    routerRef.current = router;
  }, [router]);

  const checkAccess = useCallback(async () => {
    if (!mountedRef.current) return;

    setIsLoading(true);
    setLoadError(null);

    // Create timeout promise
    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutId = setTimeout(
        () => reject(new Error("timeout")),
        ACCESS_CHECK_TIMEOUT
      );
    });

    try {
      const supabase = getSupabaseClient();

      if (!supabase) {
        const signInUrl = `/sign-in?next=${encodeURIComponent(currentPathRef.current)}`;
        routerRef.current.push(signInUrl);

        if (mountedRef.current) setIsLoading(false);

        return;
      }

      // Race between actual check and timeout
      type AccessResult =
        | { action: "redirect"; to: string; replace?: boolean }
        | { action: "error"; message: string }
        | { action: "grant"; userId: string; profile: MapProfileFields };

      const result: AccessResult = await Promise.race([
        (async (): Promise<AccessResult> => {
          // Get current session
          const { data: { session } } = await supabase.auth.getSession();

          if (!session) {
            return { action: "redirect", to: `/sign-in?next=${encodeURIComponent(currentPathRef.current)}` };
          }

          // Download Mapbox while the profile check runs, before the layout mounts.
          void import("./RestaurantMapView").catch(() => undefined);

          // Reuse single-flight shared client profile read so RestaurantMapGuard,
          // MixpanelProvider, usePaidStatus, and CrmSessionProvider share 1 DB read.
          let profile;

          try {
            profile = await getSharedClientProfile(supabase, session.user.id);
          } catch (error) {
            console.error("Error fetching profile:", error);

            // Only a missing row means no plan; a failed read must not bounce a payer.
            if (
              error &&
              typeof error === "object" &&
              "code" in error &&
              error.code === "PGRST116"
            ) {
              return { action: "redirect", to: "/pricing" };
            }

            return { action: "error", message: "Could not load your account. Please try again." };
          }

          if (!profile) {
            return { action: "redirect", to: "/pricing" };
          }

          if (isNewsletterAdvocateTier(profile.tier)) {
            return { action: "redirect", to: "/pricing", replace: true };
          }

          const redirect = getPostAuthRedirectResult(profile).destination;

          if (redirect !== "/restaurantmap") {
            return { action: "redirect", to: redirect };
          }

          return { action: "grant", userId: session.user.id, profile };
        })(),
        timeoutPromise,
      ]);

      if (!mountedRef.current) return;

      if (result.action === "redirect") {
        if (result.replace) {
          routerRef.current.replace(result.to);
        } else {
          routerRef.current.push(result.to);
        }

        setIsLoading(false);
      } else if (result.action === "error") {
        setLoadError(result.message);
        setIsLoading(false);
      } else {
        // Before the layout mounts: never show another user's cached leads.
        syncLeadCacheUser(result.userId);
        setUserId(result.userId);
        setMapProfile(result.profile);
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
    } finally {
      if (timeoutId) {
        clearTimeout(timeoutId);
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
      (_event, session) => {
        if (!session) syncLeadCacheUser(null);

        if (!session && mountedRef.current) {
          routerRef.current.push(`/sign-in?next=${encodeURIComponent(currentPathRef.current)}`);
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
        (payload: ProfileRealtimePayload) => {
          if (!mountedRef.current) return;

          if (payload.new) {
            seedSharedClientProfile(userId, {
              tier: payload.new.tier ?? null,
              team_id: payload.new.team_id ?? null,
              industry: typeof payload.new.industry === "string" ? payload.new.industry : null,
              zipcodes: Array.isArray(payload.new.zipcodes) ? (payload.new.zipcodes as string[]) : null,
              subscription_status: payload.new.subscription_status ?? null,
              subscription_cancel_at: payload.new.subscription_cancel_at ?? null,
              map_access_granted_at: payload.new.map_access_granted_at ?? null,
              utm_source: payload.new.utm_source ?? null,
            });
          }

          const redirect = getPostAuthRedirectResult({
            tier: payload.new?.tier,
            team_id: payload.new?.team_id,
            industry: payload.new?.industry,
            zipcodes: payload.new?.zipcodes,
            subscription_status: payload.new?.subscription_status,
            subscription_cancel_at: payload.new?.subscription_cancel_at,
            map_access_granted_at: payload.new?.map_access_granted_at,
            utm_source: payload.new?.utm_source,
          }).destination;

          if (redirect !== "/restaurantmap") {
            setIsAccessGranted(false);

            if (isNewsletterAdvocateTier(payload.new?.tier)) {
              routerRef.current.replace(redirect);
            } else {
              routerRef.current.push(redirect);
            }

            return;
          }

          setIsAccessGranted(true);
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
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <div className="max-w-md rounded-xl border border-red-100 bg-white p-6 text-center shadow-sm">
          <p className="mb-4 text-red-600">{loadError}</p>
          <button
            onClick={() => checkAccess()}
            className="rounded-lg bg-blue-600 px-4 py-2 text-white transition-colors hover:bg-blue-700"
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

  return (
    <QueryClientProvider client={getLeadQueryClient()}>
      <RestaurantLayout
        jobId={jobId || undefined}
        deepLinkId={deepLinkId || undefined}
        initialProfile={mapProfile}
      />
    </QueryClientProvider>
  );
}

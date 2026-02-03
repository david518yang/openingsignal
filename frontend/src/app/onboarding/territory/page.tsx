"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseClient } from "@/lib/supabase-client";
import { useTerritoryJob } from "@/hooks/useTerritoryJob";
import { CheckCircle2, AlertCircle, Loader2, MapPin } from "lucide-react";
import { RestaurantSlideIn } from "@/components/RestaurantSlideIn";

export default function TerritoryOnboardingPage() {
  const router = useRouter();
  const [zipCodes, setZipCodes] = useState<string>("");
  const [session, setSession] = useState<any>(null);
  const [showSlideIn, setShowSlideIn] = useState(false);
  const [slideInDismissed, setSlideInDismissed] = useState(false);

  const {
    jobId,
    status,
    logs,
    progress,
    totalRestaurants,
    error,
    isLoading,
    startJob,
    reset,
  } = useTerritoryJob();

  // Check authentication and tier
  useEffect(() => {
    const checkAuth = async () => {
      const supabase = getSupabaseClient();
      if (!supabase) {
        router.push("/sign-in");
        return;
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        router.push("/sign-in");
        return;
      }

      // CHECK TIER - must be pro, trial, or team to access onboarding
      const { data: profile } = await supabase
        .from("profiles")
        .select("tier")
        .eq("user_id", session.user.id)
        .maybeSingle();

      if (profile?.tier !== "pro" && profile?.tier !== "trial" && profile?.tier !== "team") {
        router.push("/pricing");
        return;
      }

      setSession(session);
    };

    checkAuth();
  }, [router]);

  const parseZipCodes = (input: string): string[] => {
    const parts = input
      .split(/[\s,\n]+/)
      .map((zip) => zip.trim())
      .filter((zip) => /^\d{5}$/.test(zip)); // Only valid 5-digit zip codes

    // Dedupe while preserving order
    const seen = new Set<string>();
    const zips: string[] = [];
    for (const z of parts) {
      if (seen.has(z)) continue;
      seen.add(z);
      zips.push(z);
    }
    return zips;
  };

  const handleStartOnboarding = async () => {
    const zips = parseZipCodes(zipCodes);
    if (zips.length === 0) {
      return;
    }

    // Get fresh session to ensure token is valid
    const supabase = getSupabaseClient();
    if (!supabase) {
      router.push("/sign-in");
      return;
    }

    const { data: { session: freshSession } } = await supabase.auth.getSession();
    if (!freshSession) {
      router.push("/sign-in");
      return;
    }

    // Update local session state
    setSession(freshSession);

    // Save zipcodes to user profile first
    try {
      const accessToken = freshSession.access_token;
      if (accessToken) {
        await fetch("/api/users/update-zipcodes", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({ zipcodes: zips }),
        });
      }
    } catch (err) {
      console.warn("Warning: Failed to save zipcodes to profile:", err);
      // Continue with job creation even if profile save fails
    }

    // Start the job using the hook (API validates pro tier)
    await startJob(zips, freshSession.user.id, freshSession.access_token);
  };

  const handleReset = () => {
    setZipCodes("");
    reset();
  };

  const handleGoToMap = () => {
    if (jobId) {
      router.push(`/restaurantmap?jobId=${jobId}`);
    }
  };

  // Calculate progress percentage
  const progressPercentage = progress
    ? Math.round((progress.processed / progress.total) * 100)
    : 0;

  // Auto-redirect on completion (with delay to show final results)
  useEffect(() => {
    if (status === "completed" && jobId && totalRestaurants !== null) {
      const timer = setTimeout(() => {
        router.push(`/restaurantmap?jobId=${jobId}`);
      }, 3500); // Give user time to see final count
      return () => clearTimeout(timer);
    }
  }, [status, jobId, totalRestaurants, router]);

  // Trigger slide-in when restaurant count > 5
  const currentCount = progress?.processed ?? 0;
  useEffect(() => {
    if (currentCount > 5 && !slideInDismissed && !showSlideIn) {
      setShowSlideIn(true);
    }
  }, [currentCount, slideInDismissed, showSlideIn]);

  const handleDismissSlideIn = () => {
    setShowSlideIn(false);
    setSlideInDismissed(true);
  };

  // Helper for relative time display
  const getRelativeTime = (timestamp: string): string => {
    try {
      const now = Date.now();
      // Parse ISO timestamp - handle both with and without timezone
      let time: number;

      if (typeof timestamp === 'string') {
        // Handle ISO format timestamps
        const parsedDate = new Date(timestamp);
        if (isNaN(parsedDate.getTime())) {
          return "now";
        }
        time = parsedDate.getTime();
      } else {
        time = timestamp as number;
      }

      const diff = Math.floor((now - time) / 1000);

      if (diff < 0) return "now";
      if (diff < 5) return "just now";
      if (diff < 60) return `${diff}s ago`;
      if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;

      const date = new Date(time);
      return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    } catch (e) {
      return "now";
    }
  };

  // Get parsed zip codes for display
  const parsedZips = parseZipCodes(zipCodes);

  // Show input screen
  if (status === "idle") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-secondary/20 p-4">
        <div className="w-full max-w-md">
          <div className="glass rounded-lg p-8 border border-primary/20 animate-slideInUp">
            <div className="mb-8">
              <h2 className="text-3xl font-syne font-bold text-foreground mb-2">
                Define Your Territory
              </h2>
              <p className="text-sm text-muted-foreground">
                Enter ZIP codes to discover new restaurants
              </p>
            </div>

            {/* ZIP Codes Input */}
            <div className="mb-6">
              <label className="block text-xs font-mono font-semibold text-muted-foreground mb-2 uppercase tracking-widest">
                ZIP Codes
              </label>
              <textarea
                value={zipCodes}
                onChange={(e) => setZipCodes(e.target.value)}
                placeholder="90001 90002 90210"
                className="w-full px-4 py-3 bg-card border border-border/40 rounded-lg text-foreground placeholder:text-muted-foreground/50 focus:ring-2 focus:ring-primary/50 focus:border-primary/50 outline-none text-sm font-syne transition-all resize-none"
                rows={4}
                disabled={isLoading}
              />

              {/* Detected ZIP Codes Display */}
              {parsedZips.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {parsedZips.map((zip) => (
                    <div
                      key={zip}
                      className="inline-flex items-center gap-1 px-3 py-1 bg-green-500/10 border border-green-500/30 rounded-full text-xs font-semibold text-green-600 dark:text-green-400"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
                      {zip}
                    </div>
                  ))}
                </div>
              )}

              {zipCodes.length > 0 && parsedZips.length === 0 && (
                <p className="text-xs text-yellow-600 dark:text-yellow-400 mt-2">
                  No valid 5-digit ZIP codes detected
                </p>
              )}

              {parsedZips.length === 0 && zipCodes.length === 0 && (
                <p className="text-xs text-muted-foreground mt-2">
                  Space, comma, or newline separated
                </p>
              )}
            </div>

            {/* Button */}
            <button
              onClick={handleStartOnboarding}
              disabled={isLoading || parsedZips.length === 0}
              className="w-full px-4 py-3 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed font-semibold text-sm transition-all"
            >
              {isLoading ? "Starting..." : `Search ${parsedZips.length} ${parsedZips.length === 1 ? "Territory" : "Territories"}`}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Show progress/running screen
  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-secondary/20 p-4 md:p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div className="glass rounded-lg p-6 md:p-8 border border-primary/20">
          <div className="flex items-start justify-between mb-6">
            <div>
              <h1 className="text-2xl font-syne font-bold text-foreground mb-2">
                Territory Search
              </h1>
              <p className="text-muted-foreground text-sm">
                Finding restaurants in your territory
              </p>
            </div>
            <div
              className={`flex items-center gap-2 px-4 py-2 rounded-full ${
                status === "completed"
                  ? "bg-green-500/10 border-green-500/20"
                  : status === "failed"
                  ? "bg-destructive/10 border-destructive/20"
                  : "bg-primary/10 border-primary/20"
              } border`}
            >
              {status === "completed" ? (
                <CheckCircle2 className="w-5 h-5 text-green-500" />
              ) : status === "failed" ? (
                <AlertCircle className="w-5 h-5 text-destructive" />
              ) : (
                <Loader2 className="w-5 h-5 text-primary animate-spin" />
              )}
              <span
                className={`font-semibold text-sm capitalize ${
                  status === "completed"
                    ? "text-green-500"
                    : status === "failed"
                    ? "text-destructive"
                    : "text-primary"
                }`}
              >
                {status === "creating" ? "Starting..." : status}
              </span>
            </div>
          </div>

          {/* Error Display */}
          {error && (
            <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-4 mb-6">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-destructive flex-shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-semibold text-destructive text-sm">
                    Error
                  </h3>
                  <p className="text-destructive/80 text-sm mt-1">{error}</p>
                </div>
              </div>
              <button
                onClick={handleReset}
                className="mt-4 px-4 py-2 bg-destructive text-destructive-foreground rounded-lg hover:bg-destructive/90 text-sm font-medium"
              >
                Try Again
              </button>
            </div>
          )}

          {/* Progress Bar */}
          {progress && progress.total > 0 && (
            <div className="mb-6">
              <div className="flex justify-between text-sm mb-2">
                <span className="font-medium text-foreground">
                  Searching restaurants...
                </span>
                <span className="text-muted-foreground font-mono">
                  {progress.processed}/{progress.total} ({progressPercentage}%)
                </span>
              </div>
              <div className="w-full bg-secondary rounded-full h-2.5 overflow-hidden">
                <div
                  className="bg-gradient-to-r from-primary to-primary/80 h-full rounded-full transition-all duration-500 ease-out"
                  style={{ width: `${progressPercentage}%` }}
                />
              </div>
            </div>
          )}

          {/* Restaurant Count - Only show final count, not discovery count */}
          {status === "completed" && totalRestaurants !== null && totalRestaurants > 0 && (
            <div className="bg-card/50 border border-border/40 rounded-lg p-5 mb-6 text-center">
              <p className="text-3xl font-bold text-foreground font-syne">
                {totalRestaurants}
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                restaurant{totalRestaurants !== 1 ? "s" : ""} researched
              </p>
            </div>
          )}

          {/* Show processing status while running */}
          {status !== "completed" && progress && progress.total > 0 && (
            <div className="bg-card/50 border border-border/40 rounded-lg p-5 mb-6 text-center">
              <p className="text-sm text-muted-foreground mb-2">Researching from</p>
              <p className="text-2xl font-bold text-foreground font-syne">
                {progress.total}
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                restaurant{progress.total !== 1 ? "s" : ""}
              </p>
            </div>
          )}

          {/* Action Button - Only shown when complete or slide-in dismissed */}
          {status === "completed" && (
            <button
              onClick={handleGoToMap}
              className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold py-3 px-6 rounded-lg transition-all duration-200 flex items-center justify-center gap-2"
            >
              <MapPin className="w-4 h-4" />
              <span>View on Map</span>
            </button>
          )}
        </div>

        {/* Status Updates - Streamlined */}
        {logs.length > 0 && status !== "completed" && (
          <div className="glass rounded-lg p-5 border border-primary/20">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
              <span className="text-sm font-medium text-foreground">Activity</span>
            </div>
            <div className="space-y-2">
              {logs
                .slice(-6)
                .reverse()
                .map((log, index) => {
                  const timeAgo = getRelativeTime(log.timestamp);
                  return (
                    <div
                      key={index}
                      className={`flex items-start gap-3 text-sm ${
                        index === 0 ? "opacity-100" : index === 1 ? "opacity-80" : "opacity-60"
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0 ${
                          log.type === "error"
                            ? "bg-destructive"
                            : log.type === "warning"
                            ? "bg-yellow-500"
                            : log.type === "success"
                            ? "bg-green-500"
                            : "bg-primary/60"
                        }`}
                      />
                      <span className="text-foreground/90 flex-1">{log.message}</span>
                      <span className="text-muted-foreground/60 text-xs whitespace-nowrap">
                        {timeAgo}
                      </span>
                    </div>
                  );
                })}
            </div>
          </div>
        )}

        {/* Success State */}
        {status === "completed" && totalRestaurants !== null && (
          <div className="glass rounded-lg p-6 border border-green-500/20 bg-green-500/5">
            <div className="flex items-start gap-4">
              <CheckCircle2 className="w-8 h-8 text-green-500 flex-shrink-0" />
              <div>
                <h3 className="font-syne font-bold text-foreground text-lg">
                  Research Complete!
                </h3>
                <p className="text-muted-foreground mt-1 text-sm">
                  {totalRestaurants > 0 ? (
                    <>Successfully researched {totalRestaurants} restaurant{totalRestaurants !== 1 ? "s" : ""} in your territory. <br /> Redirecting to map...</>
                  ) : (
                    <>No restaurants found in the selected zip codes. <br /> Returning to map...</>
                  )}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Info Box */}
        {status === "running" && (
          <div className="glass rounded-lg p-4 border border-border/30 flex items-center gap-3">
            <Loader2 className="w-4 h-4 text-muted-foreground animate-spin flex-shrink-0" />
            <p className="text-sm text-muted-foreground">
              Running in background — you can navigate away safely
            </p>
          </div>
        )}
      </div>

      {/* Slide-in Notification */}
      <RestaurantSlideIn
        isVisible={showSlideIn}
        restaurantCount={currentCount}
        onDismiss={handleDismissSlideIn}
        onViewMap={handleGoToMap}
        isJobComplete={status === "completed"}
      />
    </div>
  );
}

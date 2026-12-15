"use client";

import { parsePlanTier } from "@/lib/plan-limits";
import React, { useState, useEffect, useMemo, Suspense } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { getSupabaseClient } from "@/lib/supabase-client";
import { useTerritoryJob } from "@/hooks/useTerritoryJob";
import { useElapsedTime } from "@/hooks/useElapsedTime";
import { CheckCircle2, AlertCircle, MapPin, Loader2, Settings, LogOut } from "lucide-react";
import { trackEvent } from "@/lib/mixpanel";
import { useTransition } from "@/components/TransitionProvider";
import { ProgressHeader } from "@/components/territory/ProgressHeader";
import { AgentGrid } from "@/components/territory/AgentGrid";
import { RecentlyFound } from "@/components/territory/RecentlyFound";

function TerritoryJobContent() {
  const router = useRouter();
  const pathname = usePathname() || "/";
  const { navigateWithTransition } = useTransition();
  const searchParams = useSearchParams();
  const jobIdParam = searchParams.get("jobId");

  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userAvatar, setUserAvatar] = useState<string | null>(null);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [isExiting, setIsExiting] = useState(false);

  const {
    status,
    agentLogs,
    recentRestaurants,
    activeAgents,
    progress,
    totalRestaurants,
    error,
    startedAt,
    subscribeToJob,
    reset,
  } = useTerritoryJob();

  const {
    elapsedMs,
    elapsedFormatted,
    start: startTimer,
    startFrom: startTimerFrom,
    stop: stopTimer,
    reset: resetTimer,
  } = useElapsedTime();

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

      // CHECK TIER - must be on a paid or trial plan to access
      const { data: profile } = await supabase
        .from("profiles")
        .select("tier")
        .eq("user_id", session.user.id)
        .maybeSingle();

      const tier = parsePlanTier(profile?.tier);

      if (!tier || tier === "free") {
        router.push("/pricing");

        return;
      }

      setUserEmail(session.user.email || null);
      setUserAvatar(session.user.user_metadata?.avatar_url || null);
      setIsAuthorized(true);

      // Subscribe to the job if we have a jobId
      if (jobIdParam) {
        subscribeToJob(jobIdParam);
      }
    };

    checkAuth();
  }, [router, jobIdParam, subscribeToJob]);

  // Track Territory Job Completed
  useEffect(() => {
    if (status === "completed") {
      trackEvent("Territory Job Completed", {
        job_id: jobIdParam,
        restaurant_count: totalRestaurants,
        processed: progress?.processed ?? 0,
        total: progress?.total ?? 0,
      });
    }
  }, [status]); // eslint-disable-line react-hooks/exhaustive-deps

  // Handle timer based on status and startedAt
  // NOTE: elapsedMs is intentionally excluded from deps to avoid infinite re-render loop
  // (startTimerFrom sets elapsedMs, which would retrigger this effect)
  useEffect(() => {
    if (status === "running") {
      if (startedAt) {
        startTimerFrom(startedAt);
      } else {
        startTimer();
      }
    } else if (status === "completed" || status === "failed") {
      stopTimer();

      // For direct navigation to a completed job, show final elapsed time
      if (startedAt) {
        startTimerFrom(startedAt);
        setTimeout(() => stopTimer(), 50);
      }
    }
  }, [status, startedAt, startTimer, startTimerFrom, stopTimer]);

  const handleSignOut = async () => {
    const supabase = getSupabaseClient();

    if (!supabase) return;
    localStorage.removeItem("os_ref");
    await supabase.auth.signOut();
    router.push("/");
  };

  const openSettings = () => {
    setShowProfileMenu(false);
    const nextParams = new URLSearchParams(searchParams.toString());
    nextParams.set("settings", "1");
    const nextQuery = nextParams.toString();
    router.push(nextQuery ? `${pathname}?${nextQuery}` : pathname, {
      scroll: false,
    });
  };

  const getInitials = (email: string) => {
    return email.charAt(0).toUpperCase();
  };

  // Calculate restaurants per minute
  const restaurantsPerMinute = useMemo(() => {
    if (!progress || elapsedMs < 1000) return 0;
    const minutes = elapsedMs / 60000;

    return minutes > 0 ? progress.processed / minutes : 0;
  }, [progress, elapsedMs]);

  // Calculate estimated remaining time
  const estimatedRemaining = useMemo(() => {
    if (!progress || restaurantsPerMinute < 0.1) return null;
    const remaining = progress.total - progress.processed;
    const minutesRemaining = remaining / restaurantsPerMinute;

    if (minutesRemaining < 1) return "< 1 min";

    if (minutesRemaining < 60) return `~${Math.round(minutesRemaining)} min`;

    const hours = Math.floor(minutesRemaining / 60);
    const mins = Math.round(minutesRemaining % 60);

    return `~${hours}h ${mins}m`;
  }, [progress, restaurantsPerMinute]);

  const handleGoToMap = () => {
    trackEvent("View Map Clicked", {
      job_id: jobIdParam,
      restaurant_count: totalRestaurants,
    });

    if (jobIdParam) {
      setIsExiting(true);

      // Store job context for the map page to pick up
      try {
        sessionStorage.setItem(
          "os_job_context",
          JSON.stringify({
            jobId: jobIdParam,
            status,
            totalRestaurants,
            processed: progress?.processed ?? 0,
            total: progress?.total ?? 0,
          })
        );
      } catch {}

      // Delay navigation slightly for exit animation
      setTimeout(() => {
        navigateWithTransition(`/restaurantmap?jobId=${jobIdParam}`);
      }, 150);
    }
  };

  const handleNewSearch = () => {
    resetTimer();
    reset();
    router.push("/restaurantmap");
  };

  const currentCount = progress?.processed ?? 0;
  const showMapButton = (currentCount >= 10 && status === "running") || status === "completed";

  // Show loading while checking auth
  if (!isAuthorized) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  // No jobId provided
  if (!jobIdParam) {
    return (
      <div className="min-h-screen bg-background">
        <header className="pt-6 pb-4 px-6 sm:px-8">
          <div className="max-w-7xl mx-auto">
            <Link
              href="/"
              className="text-2xl font-bold tracking-tight text-foreground transition-all duration-300 hover:opacity-80"
            >
              OpeningSignal
            </Link>
          </div>
        </header>
        <div className="flex items-center justify-center px-4 py-12">
          <div className="text-center">
            <h2 className="text-xl font-bold text-foreground mb-2">No Job Found</h2>
            <p className="text-muted-foreground mb-4">No job ID was provided.</p>
            <button
              onClick={handleNewSearch}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 font-semibold text-sm"
            >
              Start New Search
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <motion.div
      className="h-screen bg-background flex flex-col overflow-hidden"
      animate={isExiting ? { scale: 1.02, opacity: 0 } : { scale: 1, opacity: 1 }}
      transition={{ duration: 0.15 }}
    >
      {/* Header */}
      <header className="pt-6 pb-4 px-6 sm:px-8 flex-shrink-0">
        <div className="max-w-7xl mx-auto">
          <Link
            href="/"
            className="text-2xl font-bold tracking-tight text-foreground transition-all duration-300 hover:opacity-80"
          >
            OpeningSignal
          </Link>
        </div>
      </header>

      {/* Main content - fills remaining viewport */}
      <div className="flex-1 flex flex-col px-6 sm:px-8 pb-4 min-h-0">
        <div className="max-w-7xl mx-auto flex-1 flex flex-col gap-4 min-h-0 w-full">
          {/* Top Panel: Progress Header + Recent Restaurants in one card */}
          <div className="flex-[2] rounded-lg border border-border/50 bg-card flex flex-col lg:flex-row overflow-hidden min-h-0">
            <div className="lg:flex-[3] min-w-0 overflow-auto">
              <ProgressHeader
                processed={progress?.processed ?? 0}
                total={progress?.total ?? 0}
                status={status as "creating" | "running" | "completed" | "failed"}
                elapsedTime={elapsedFormatted}
                estimatedRemaining={estimatedRemaining}
                restaurantsPerMinute={restaurantsPerMinute}
              />
            </div>
            <div className="lg:flex-[2] min-w-0 border-t lg:border-t-0 lg:border-l border-border/30 overflow-hidden">
              <RecentlyFound restaurants={recentRestaurants} />
            </div>
          </div>

          {/* Error Display */}
          {error && (
            <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-4 flex-shrink-0">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-destructive flex-shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-semibold text-destructive text-sm">Error</h3>
                  <p className="text-destructive/80 text-sm mt-1">{error}</p>
                </div>
              </div>
              <button
                onClick={handleNewSearch}
                className="mt-4 px-4 py-2 bg-destructive text-destructive-foreground rounded-lg hover:bg-destructive/90 text-sm font-medium"
              >
                Try Again
              </button>
            </div>
          )}

          {/* Agent Grid - fills remaining space */}
          <div className="flex-[3] min-h-0">
            <AgentGrid agentLogs={agentLogs} activeAgents={activeAgents} />
          </div>
        </div>
      </div>

      {/* Slide-in View on Map button - top right */}
      <AnimatePresence>
        {showMapButton && (
          <motion.button
            initial={{ x: 300, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 300, opacity: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
            onClick={handleGoToMap}
            className="fixed top-20 right-6 z-50 bg-emerald-500 hover:bg-emerald-600 text-white font-semibold py-2.5 px-5 rounded-lg shadow-lg transition-colors flex items-center gap-2"
          >
            <MapPin className="w-4 h-4" />
            <span>View on Map</span>
            <span className="text-xs opacity-80">({currentCount}+)</span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Success State - overlay */}
      <AnimatePresence>
        {status === "completed" && totalRestaurants !== null && (
          <motion.div
            initial={{ y: -100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -100, opacity: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
            className="fixed top-20 right-6 z-50 rounded-lg p-4 border border-emerald-500/30 bg-card shadow-lg max-w-sm"
          >
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-500 flex-shrink-0" />
              <div className="flex-1">
                <h3 className="font-bold text-foreground text-sm">
                  Research Complete!
                </h3>
                <p className="text-muted-foreground mt-1 text-xs">
                  {totalRestaurants > 0 ? (
                    <>
                      {totalRestaurants.toLocaleString()} restaurant{totalRestaurants !== 1 ? "s" : ""} found.
                    </>
                  ) : (
                    <>No restaurants found in the selected zip codes.</>
                  )}
                </p>
              </div>
              <button
                onClick={handleGoToMap}
                className="bg-emerald-500 hover:bg-emerald-600 text-white font-semibold py-1.5 px-3 rounded-lg transition-all flex items-center gap-1.5 text-sm"
              >
                <MapPin className="w-3.5 h-3.5" />
                View
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Profile menu - bottom right */}
      <div className="fixed bottom-6 right-6 z-50">
        <div className="relative">
          <button
            onClick={() => setShowProfileMenu(!showProfileMenu)}
            className="w-10 h-10 rounded-full bg-slate-700 text-white flex items-center justify-center text-sm font-medium shadow-lg hover:bg-slate-600 transition-colors overflow-hidden"
          >
            {userAvatar ? (
              <img
                src={userAvatar}
                alt=""
                className="w-full h-full object-cover"
              />
            ) : userEmail ? (
              getInitials(userEmail)
            ) : (
              "?"
            )}
          </button>

          {/* Dropdown menu */}
          {showProfileMenu && (
            <div className="absolute bottom-12 right-0 bg-card rounded-lg shadow-lg border border-border py-1 min-w-[160px]">
              {userEmail && (
                <div className="px-3 py-2 text-xs text-muted-foreground border-b border-border truncate">
                  {userEmail}
                </div>
              )}
              <button
                type="button"
                onClick={openSettings}
                className="flex items-center gap-2 px-3 py-2 text-sm text-foreground hover:bg-muted transition-colors"
              >
                <Settings className="w-4 h-4" />
                Settings
              </button>
              <button
                onClick={handleSignOut}
                className="flex items-center gap-2 px-3 py-2 text-sm text-foreground hover:bg-muted transition-colors w-full text-left"
              >
                <LogOut className="w-4 h-4" />
                Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}

export default function TerritoryJobPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      }
    >
      <TerritoryJobContent />
    </Suspense>
  );
}

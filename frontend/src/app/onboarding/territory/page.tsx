"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { getSupabaseClient } from "@/lib/supabase-client";
import { territoryService } from "@/services/territoryService";
import { useTransition } from "@/components/TransitionProvider";
import { Settings, LogOut, Loader2, CheckCircle2 } from "lucide-react";
import { trackEvent } from "@/lib/mixpanel";

export default function TerritoryEntryPage() {
  const router = useRouter();
  const { navigateWithTransition } = useTransition();
  const [zipCodes, setZipCodes] = useState<string>("");
  const [isLoading, setIsLoading] = useState(false);
  const [isNavigating, setIsNavigating] = useState(false);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userAvatar, setUserAvatar] = useState<string | null>(null);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [session, setSession] = useState<any>(null);
  const [userTier, setUserTier] = useState<string | null>(null);

  // Zip code limits by tier
  const ZIP_LIMITS: Record<string, number> = {
    basic: 10,
    pro: 25,
    trial: 25,
    team: 999, // effectively unlimited
  };
  const maxZips = ZIP_LIMITS[userTier ?? "basic"] ?? 10;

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

      if (!profile?.tier || !["basic", "pro", "trial", "team"].includes(profile.tier)) {
        router.push("/pricing");
        return;
      }

      setUserTier(profile.tier);
      setSession(session);
      setUserEmail(session.user.email || null);
      setUserAvatar(session.user.user_metadata?.avatar_url || null);
      setIsAuthorized(true);
      trackEvent("Territory Setup Started");
    };

    checkAuth();
  }, [router]);

  const handleSignOut = async () => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    await supabase.auth.signOut();
    router.push("/");
  };

  const getInitials = (email: string) => {
    return email.charAt(0).toUpperCase();
  };

  const parseZipCodes = (input: string): string[] => {
    const parts = input
      .split(/[\s,\n]+/)
      .map((zip) => zip.trim())
      .filter((zip) => /^\d{5}$/.test(zip));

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

    trackEvent("Territory Search Started", { zip_count: zips.length });
    setIsLoading(true);
    setError(null);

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

    try {
      // Save zipcodes to profile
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

      // Create the job
      const result = await territoryService.createJob(
        zips,
        freshSession.user.id,
        freshSession.access_token
      );

      if (result.error || !result.job_id) {
        throw new Error(result.error || "Failed to create job");
      }

      // Redirect to job page with smooth transition
      setIsNavigating(true);
      navigateWithTransition(`/onboarding/territory/job?jobId=${result.job_id}`);
    } catch (err) {
      console.error("Error starting job:", err);
      setError(err instanceof Error ? err.message : "Failed to start job");
      setIsLoading(false);
    }
  };

  const parsedZips = parseZipCodes(zipCodes);

  // Show loading while checking auth
  if (!isAuthorized) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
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
        <div className="w-full max-w-md">
          <div className="rounded-lg border border-border/50 bg-card p-8">
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-foreground mb-2">
                Define Your Territory
              </h2>
              <p className="text-sm text-muted-foreground">
                Enter ZIP codes to discover new restaurants
              </p>
            </div>

            {error && (
              <div className="mb-4 p-3 bg-destructive/10 border border-destructive/20 rounded-lg text-destructive text-sm">
                {error}
              </div>
            )}

            <div className="mb-6">
              <label className="block text-xs font-medium text-muted-foreground mb-2 uppercase tracking-wide">
                ZIP Codes
              </label>
              <textarea
                value={zipCodes}
                onChange={(e) => setZipCodes(e.target.value)}
                placeholder="90001 90002 90210"
                className="w-full px-4 py-3 bg-background border border-border rounded-lg text-foreground placeholder:text-muted-foreground/50 focus:ring-2 focus:ring-primary/50 focus:border-primary/50 outline-none text-sm transition-all resize-none"
                rows={4}
                disabled={isLoading}
              />

              {parsedZips.length > 0 && (
                <div className="mt-3">
                  <div className="text-xs text-muted-foreground mb-2">
                    {parsedZips.length} / {maxZips} zip codes
                    {parsedZips.length > maxZips && (
                      <span className="text-destructive ml-2">
                        (exceeds {userTier} plan limit of {maxZips})
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {parsedZips.slice(0, maxZips).map((zip) => (
                      <div
                        key={zip}
                        className="inline-flex items-center gap-1 px-3 py-1 bg-emerald-500/10 border border-emerald-500/30 rounded-full text-xs font-semibold text-emerald-600 dark:text-emerald-400"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        {zip}
                      </div>
                    ))}
                    {parsedZips.slice(maxZips).map((zip) => (
                      <div
                        key={zip}
                        className="inline-flex items-center gap-1 px-3 py-1 bg-destructive/10 border border-destructive/30 rounded-full text-xs font-semibold text-destructive"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-destructive" />
                        {zip}
                      </div>
                    ))}
                  </div>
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

            <button
              onClick={handleStartOnboarding}
              disabled={isLoading || isNavigating || parsedZips.length === 0 || parsedZips.length > maxZips}
              className="w-full px-4 py-3 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed font-semibold text-sm transition-all flex items-center justify-center gap-2"
            >
              {isNavigating ? (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  Opening progress view...
                </>
              ) : isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Starting...
                </>
              ) : (
                `Search ${parsedZips.length} ${parsedZips.length === 1 ? "Territory" : "Territories"}`
              )}
            </button>
          </div>
        </div>
      </div>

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
              <Link
                href="/settings"
                className="flex items-center gap-2 px-3 py-2 text-sm text-foreground hover:bg-muted transition-colors"
                onClick={() => setShowProfileMenu(false)}
              >
                <Settings className="w-4 h-4" />
                Settings
              </Link>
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
    </div>
  );
}

"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseClient } from "@/lib/supabase-client";

export default function TerritoryOnboardingPage() {
  const router = useRouter();
  const [zipCodes, setZipCodes] = useState<string>("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [session, setSession] = useState<any>(null);

  // Check authentication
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
      setSession(session);
    };

    checkAuth();
  }, [router]);

  const parseZipCodes = (input: string): string[] => {
    const parts = input
      .split(/[\s,\n]+/)
      .map((zip) => zip.trim())
      .filter((zip) => zip.length > 0);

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
    setError(null);

    const zips = parseZipCodes(zipCodes);
    if (zips.length === 0) {
      setError("Please enter at least one ZIP code");
      return;
    }

    if (!session) {
      setError("Authentication required");
      return;
    }

    try {
      setIsLoading(true);
      console.log("Saving zipcodes for user:", session.user.id);

      // Save zipcodes to profile using server-side upsert (avoids RLS issues).
      const accessToken = session?.access_token;
      if (!accessToken) {
        throw new Error("Missing access token - please sign in again");
      }

      const saveResp = await fetch("/api/users/update-zipcodes", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ zipcodes: zips }),
      });

      if (!saveResp.ok) {
        const msg = await saveResp.text();
        throw new Error(
          `Failed to save zipcodes to your profile (${saveResp.status}): ${msg}`
        );
      }

      // TODO: Re-enable backend job creation when ready
      // Uncomment the code below and remove the router.push("/restaurantmap") line
      /*
      const backendUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/start_job';

      const response = await fetch(backendUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          zipcodes: zips,
          user_id: session.user.id
        })
      });

      if (!response.ok) {
        throw new Error(`Backend error: ${response.statusText}`);
      }

      const data = await response.json();

      if (data.job_id) {
        router.push(`/status/${data.job_id}`);
      } else {
        throw new Error("No job_id returned from backend");
      }
      */

      // Temporary: Skip backend job creation and go directly to map
      router.push("/restaurantmap");

    } catch (err) {
      const errorMsg =
        err instanceof Error ? err.message : "Failed to save zipcodes";
      setError(errorMsg);
      console.error("Save zipcodes error:", err);
    } finally {
      setIsLoading(false);
    }
  };

  // Show input screen
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-secondary/20 p-4">
      <div className="w-full max-w-md">
        <div className="glass rounded-lg p-8 border border-primary/20 animate-slideInUp">
          <h2 className="text-2xl font-syne font-bold text-foreground mb-2">
            Set Your Territory
          </h2>
          <p className="text-sm text-muted-foreground mb-6">
            Enter the ZIP codes where you want to find restaurants. Contact info
            will be enriched in the background.
          </p>

          {/* ZIP Codes Input */}
          <div className="mb-6">
            <label className="block text-xs font-mono font-semibold text-muted-foreground mb-2 uppercase tracking-widest">
              ZIP Codes (comma separated)
            </label>
            <textarea
              value={zipCodes}
              onChange={(e) => setZipCodes(e.target.value)}
              placeholder="90001, 90002, 90210"
              className="w-full px-4 py-3 bg-card border border-border/40 rounded-lg text-foreground placeholder:text-muted-foreground/50 focus:ring-2 focus:ring-primary/50 focus:border-primary/50 outline-none text-sm font-syne transition-all resize-none"
              rows={4}
              disabled={isLoading}
            />
          </div>

          {/* Error Display */}
          {error && (
            <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-3 mb-6 animate-slideInUp">
              <p className="text-xs text-destructive font-medium">{error}</p>
            </div>
          )}

          {/* Buttons */}
          <div className="flex gap-3">
            <button
              onClick={handleStartOnboarding}
              disabled={isLoading || zipCodes.trim().length === 0}
              className="flex-1 px-4 py-3 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed font-semibold text-sm transition-all"
            >
              {isLoading ? "Saving..." : "Continue to Map"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

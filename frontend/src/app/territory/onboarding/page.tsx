"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase-client";
import { useTerritoryJobStream } from "@/hooks/useTerritoryJobStream";

export default function TerritoryOnboardingPage() {
  const router = useRouter();
  const [zipCodes, setZipCodes] = useState<string>("");
  const [currentJobId, setCurrentJobId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [session, setSession] = useState<any>(null);

  const {
    progress,
    error: streamError,
    isComplete,
    isConnected,
  } = useTerritoryJobStream(currentJobId);

  // Check authentication
  useEffect(() => {
    const checkAuth = async () => {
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

  // Handle stream errors
  useEffect(() => {
    if (streamError) {
      setError(streamError);
    }
  }, [streamError]);

  // Handle job completion
  useEffect(() => {
    if (!progress || !isComplete) {
      return;
    }

    if (progress.status === "completed") {
      setTimeout(() => {
        // Redirect to restaurantmap after territory job completes
        router.push("/restaurantmap");
      }, 1500);
    }
  }, [isComplete, progress, router]);

  const parseZipCodes = (input: string): string[] => {
    return input
      .split(",")
      .map((zip) => zip.trim())
      .filter((zip) => zip.length > 0);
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
      // Placeholder: backend batch job removed; will be replaced with Modal serverless container runner.
      // Keep UX: validate inputs, then show a clear message.
      console.log("🧩 Territory setup placeholder (Modal runner not deployed yet)", {
        zip_codes: zips,
      });
      setError(
        "Territory setup is temporarily disabled. Placeholder until the Modal container runner is deployed."
      );
      setCurrentJobId(null);
    } catch (err) {
      const errorMsg =
        err instanceof Error ? err.message : "Failed to create job";
      setError(errorMsg);
      console.error("Create job error:", err);
      setCurrentJobId(null);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSkip = () => {
    router.push("/restaurantmap");
  };

  // Show progress screen while job is running
  if (currentJobId && progress) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-secondary/20 p-4">
        <div className="w-full max-w-md">
          <div className="glass rounded-lg p-8 border border-primary/20">
            <h2 className="text-2xl font-syne font-bold text-foreground mb-8 text-center">
              Setting up your territories
            </h2>

            {/* Status Badge */}
            <div className="flex justify-center mb-8">
              <span
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold transition-all ${
                  progress.status === "completed"
                    ? "bg-success/20 text-success"
                    : progress.status === "failed"
                    ? "bg-destructive/20 text-destructive"
                    : "bg-primary/20 text-primary"
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-current animate-pulse"></span>
                {progress.status === "completed"
                  ? "Complete!"
                  : progress.status === "failed"
                  ? "Failed"
                  : "Processing"}
              </span>
            </div>

            {/* Progress Bar */}
            <div className="mb-8">
              <div className="flex justify-between text-xs font-mono text-muted-foreground mb-2">
                <span>PROGRESS</span>
                <span className="text-primary font-bold">
                  {progress.progress_percentage.toFixed(0)}%
                </span>
              </div>
              <div className="w-full bg-muted/30 rounded-full h-3 overflow-hidden">
                <div
                  className={`h-3 rounded-full transition-all duration-300 ${
                    progress.status === "failed"
                      ? "bg-destructive"
                      : "bg-primary"
                  }`}
                  style={{ width: `${progress.progress_percentage}%` }}
                />
              </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-4 bg-muted/10 rounded-lg p-4 mb-8">
              <div className="text-center">
                <p className="text-2xl font-syne font-bold text-foreground">
                  {progress.total_restaurants}
                </p>
                <p className="text-xs text-muted-foreground mt-1">Total</p>
              </div>
              <div className="text-center border-l border-r border-border/20">
                <p className="text-2xl font-syne font-bold text-primary">
                  {progress.processed_restaurants}
                </p>
                <p className="text-xs text-muted-foreground mt-1">Processed</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-syne font-bold text-success">
                  {progress.successful_contacts}
                </p>
                <p className="text-xs text-muted-foreground mt-1">Found</p>
              </div>
            </div>

            {/* Error Display */}
            {progress.status === "failed" && progress.error_message && (
              <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-4 mb-4">
                <p className="text-xs text-destructive font-medium">
                  {progress.error_message}
                </p>
              </div>
            )}

            {/* Success Message */}
            {progress.status === "completed" && (
              <div className="bg-success/10 border border-success/20 rounded-lg p-4 mb-4">
                <p className="text-sm text-success font-medium">
                  ✓ Contacts loaded! Redirecting to your restaurants...
                </p>
              </div>
            )}

            {/* Connection Status */}
            <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
              <div
                className={`w-2 h-2 rounded-full transition-colors ${
                  isConnected ? "bg-success animate-pulse" : "bg-destructive"
                }`}
              />
              <span>{isConnected ? "LIVE" : "RECONNECTING..."}</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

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
              {isLoading ? "Starting..." : "Start Setup"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

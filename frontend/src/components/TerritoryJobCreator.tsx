"use client";

import { useState, useEffect } from "react";
import {
  useTerritoryJobStream,
  type JobProgress as StreamJobProgress,
} from "@/hooks/useTerritoryJobStream";

const BACKEND_API_BASE = process.env.NEXT_PUBLIC_BACKEND_URL
  ? `${process.env.NEXT_PUBLIC_BACKEND_URL}/api/territory-jobs`
  : "https://api.openingsignal.com/api/territory-jobs";

interface JobMetadata {
  id: string;
  zip_codes: string[];
  created_at: string;
  completed_at: string | null;
}

export default function TerritoryJobCreator() {
  const [zipCodes, setZipCodes] = useState<string>("");
  const [minConfidence, setMinConfidence] = useState<number>(0);
  const [estimatedCount, setEstimatedCount] = useState<number | null>(null);
  const [currentJobId, setCurrentJobId] = useState<string | null>(null);
  const [jobMetadata, setJobMetadata] = useState<JobMetadata | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Use the streaming hook for real-time progress updates
  const {
    progress,
    error: streamError,
    isComplete,
    isConnected,
  } = useTerritoryJobStream(currentJobId);

  // Parse comma-separated ZIP codes
  const parseZipCodes = (input: string): string[] => {
    return input
      .split(",")
      .map((zip) => zip.trim())
      .filter((zip) => zip.length > 0);
  };

  // Estimate count using backend API
  const handleEstimate = async () => {
    setError(null);
    setEstimatedCount(null);

    const zips = parseZipCodes(zipCodes);
    if (zips.length === 0) {
      setError("Please enter at least one ZIP code");
      return;
    }

    try {
      setIsLoading(true);

      // Call backend API to estimate count
      const response = await fetch(`${BACKEND_API_BASE}/estimate-count`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          zip_codes: zips,
          filters: {
            min_confidence_score: minConfidence,
          },
        }),
      });

      if (!response.ok) {
        throw new Error(`API error: ${response.statusText}`);
      }

      const data = await response.json();
      const count = data.estimated_count;

      setEstimatedCount(count);

      if (count === 0) {
        setError(
          "No restaurants found for the selected ZIP codes and confidence level."
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to estimate");
      console.error("Estimate error:", err);
    } finally {
      setIsLoading(false);
    }
  };

  // Handle completion and redirect
  useEffect(() => {
    if (!progress || !isComplete) {
      return;
    }

    if (progress.status === "completed") {
      setTimeout(() => {
        alert(
          `Job completed successfully!\n\nTotal: ${progress.total_restaurants}\nWith Contact: ${progress.successful_contacts}\n\nRedirecting to results...`
        );
        window.location.href = `/territory/results/${currentJobId}`;
      }, 1000);
    }
  }, [isComplete, progress, currentJobId]);

  // Handle stream errors
  useEffect(() => {
    if (streamError) {
      setError(streamError);
    }
  }, [streamError]);

  // Create job (with automatic estimate)
  const handleCreateJob = async () => {
    setError(null);

    const zips = parseZipCodes(zipCodes);
    if (zips.length === 0) {
      setError("Please enter at least one ZIP code");
      return;
    }

    try {
      setIsLoading(true);

      // Step 1: Estimate count first
      if (estimatedCount === null) {
        console.log("Estimating count first...");
        const estimateResponse = await fetch(
          `${BACKEND_API_BASE}/estimate-count`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              zip_codes: zips,
              filters: {
                min_confidence_score: minConfidence,
              },
            }),
          }
        );

        if (!estimateResponse.ok) {
          throw new Error(`Estimate error: ${estimateResponse.statusText}`);
        }

        const estimateData = await estimateResponse.json();
        const count = estimateData.estimated_count;
        setEstimatedCount(count);

        if (count === 0) {
          setError(
            "No restaurants found for the selected ZIP codes and confidence level."
          );
          return;
        }

        console.log(`Estimated ${count} restaurants`);
      }

      // Step 2: Create job
      console.log("Creating job...");
      const response = await fetch(`${BACKEND_API_BASE}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          zip_codes: zips,
          filters: {
            min_confidence_score: minConfidence,
          },
        }),
      });

      if (!response.ok) {
        throw new Error(`API error: ${response.statusText}`);
      }

      const job = await response.json();

      // Store metadata and start streaming
      setJobMetadata({
        id: job.id,
        zip_codes: job.zip_codes,
        created_at: job.created_at,
        completed_at: job.completed_at,
      });
      setCurrentJobId(job.id);

      console.log("✅ Job created:", job.id);
    } catch (err) {
      const errorMsg =
        err instanceof Error ? err.message : "Failed to create job";
      setError(errorMsg);
      console.error("Create job error:", err);
      setCurrentJobId(null);
      setJobMetadata(null);
    } finally {
      setIsLoading(false);
    }
  };

  const estimatedTimeSeconds = estimatedCount || 0;
  const estimatedTimeMinutes = Math.ceil(estimatedTimeSeconds / 60);

  return (
    <div className="glass rounded-lg p-6 md:p-8 border border-primary/20 animate-slideInUp">
      <h2 className="text-2xl font-syne font-bold text-foreground mb-6">
        Start Enrichment Job
      </h2>

      {/* ZIP Codes Input */}
      <div className="mb-5">
        <label className="block text-xs font-mono font-semibold text-muted-foreground mb-2 uppercase tracking-widest">
          ZIP Codes
        </label>
        <input
          type="text"
          value={zipCodes}
          onChange={(e) => setZipCodes(e.target.value)}
          placeholder="90001, 90002, 90210"
          className="w-full px-4 py-2.5 bg-card border border-border/40 rounded-lg text-foreground placeholder:text-muted-foreground/50 focus:ring-2 focus:ring-primary/50 focus:border-primary/50 outline-none text-sm font-syne transition-all"
          disabled={isLoading}
        />
        <p className="text-xs text-muted-foreground mt-1.5">
          Enter comma-separated ZIP codes to search
        </p>
      </div>

      {/* Min Confidence Score */}
      <div className="mb-5">
        <div className="flex justify-between items-center mb-3">
          <label className="text-xs font-mono font-semibold text-muted-foreground uppercase tracking-widest">
            Minimum Confidence
          </label>
          <span className="text-sm font-syne font-bold text-primary">
            {minConfidence}%
          </span>
        </div>
        <div className="px-1">
          <input
            type="range"
            min="0"
            max="100"
            value={minConfidence}
            onChange={(e) => setMinConfidence(parseInt(e.target.value))}
            className="w-full h-2 bg-muted/30 rounded-full appearance-none cursor-pointer accent-primary"
            disabled={isLoading}
          />
        </div>
        <div className="flex justify-between text-xs text-muted-foreground/60 mt-2">
          <span>Low confidence</span>
          <span>High confidence</span>
        </div>
      </div>

      {/* Buttons */}
      <div className="grid grid-cols-2 gap-3 mb-5">
        <button
          onClick={handleEstimate}
          disabled={isLoading}
          className="px-4 py-2.5 bg-secondary text-secondary-foreground rounded-lg hover:bg-secondary/90 disabled:opacity-50 disabled:cursor-not-allowed font-semibold text-sm transition-all"
        >
          {isLoading ? "..." : "Estimate"}
        </button>
        <button
          onClick={handleCreateJob}
          disabled={isLoading}
          className="px-4 py-2.5 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed font-semibold text-sm transition-all"
        >
          {isLoading ? "Processing..." : "Create Job"}
        </button>
      </div>

      {/* Estimate Display */}
      {estimatedCount !== null && estimatedCount > 0 && (
        <div className="bg-primary/10 border border-primary/20 rounded-lg p-4 mb-5 animate-slideInUp">
          <div className="flex justify-between items-start gap-4">
            <div>
              <p className="text-sm font-syne font-bold text-foreground">
                {estimatedCount} restaurants found
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                ~{estimatedTimeMinutes}s processing time expected
              </p>
            </div>
            <span className="text-xs font-mono text-primary font-semibold px-2 py-1 bg-primary/20 rounded">
              Ready
            </span>
          </div>
        </div>
      )}

      {/* Error Display */}
      {error && (
        <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-4 mb-5 animate-slideInUp">
          <p className="text-xs text-destructive font-medium">{error}</p>
        </div>
      )}

      {/* Progress Display */}
      {progress && jobMetadata && (
        <div className="bg-card rounded-lg border border-border/40 p-6 mt-8 space-y-5 animate-slideInUp">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-syne font-bold text-foreground">Progress</h3>
            <div className="flex items-center gap-2">
              <div
                className={`w-2.5 h-2.5 rounded-full transition-colors ${
                  isConnected ? "bg-success animate-pulse" : "bg-destructive"
                }`}
              />
              <span className="text-xs font-mono text-muted-foreground">
                {isConnected ? "LIVE" : "RECONNECTING..."}
              </span>
            </div>
          </div>

          {/* Status Badge */}
          <div>
            <span
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${
                progress.status === "completed"
                  ? "bg-success/20 text-success"
                  : progress.status === "failed"
                  ? "bg-destructive/20 text-destructive"
                  : "bg-primary/20 text-primary"
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-current"></span>
              {progress.status === "completed"
                ? "COMPLETED"
                : progress.status === "failed"
                ? "FAILED"
                : "PROCESSING"}
            </span>
          </div>

          {/* Progress Bar */}
          <div>
            <div className="flex justify-between text-xs font-mono text-muted-foreground mb-2">
              <span>PROGRESS</span>
              <span className="text-primary font-bold">
                {progress.progress_percentage.toFixed(0)}%
              </span>
            </div>
            <div className="w-full bg-muted/30 rounded-full h-2 overflow-hidden">
              <div
                className={`h-2 rounded-full transition-all duration-300 ${
                  progress.status === "failed" ? "bg-destructive" : "bg-primary"
                }`}
                style={{ width: `${progress.progress_percentage}%` }}
              />
            </div>
          </div>

          {/* Compact Stats */}
          <div className="grid grid-cols-3 gap-3 bg-muted/10 rounded-lg p-4">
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

          {/* View Results Button */}
          {progress.status === "completed" && (
            <button
              onClick={() => {
                window.location.href = `/territory/results/${jobMetadata.id}`;
              }}
              className="w-full px-4 py-3 bg-gradient-to-r from-success to-success/80 text-white rounded-lg hover:shadow-lg font-semibold text-sm transition-all flex items-center justify-center gap-2"
            >
              <span>View Results</span>
              <span>→</span>
            </button>
          )}

          {/* Error Message */}
          {progress.status === "failed" && progress.error_message && (
            <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-3 mt-4">
              <p className="text-xs text-destructive font-medium">{progress.error_message}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

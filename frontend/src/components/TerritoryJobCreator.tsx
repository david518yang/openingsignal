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
    <div className="bg-white rounded-lg shadow-md p-6">
      <h2 className="text-xl font-bold text-gray-900 mb-4">
        Create Territory Job
      </h2>

      {/* ZIP Codes Input */}
      <div className="mb-3">
        <label className="block text-xs font-semibold text-gray-700 mb-1 uppercase tracking-wide">
          ZIP Codes
        </label>
        <input
          type="text"
          value={zipCodes}
          onChange={(e) => setZipCodes(e.target.value)}
          placeholder="90001, 90002, 90210"
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none text-sm"
          disabled={isLoading}
        />
      </div>

      {/* Min Confidence Score */}
      <div className="mb-3">
        <div className="flex justify-between items-center mb-1">
          <label className="text-xs font-semibold text-gray-700 uppercase tracking-wide">
            Confidence Score
          </label>
          <span className="text-sm font-medium text-blue-600">
            {minConfidence}%
          </span>
        </div>
        <input
          type="range"
          min="0"
          max="100"
          value={minConfidence}
          onChange={(e) => setMinConfidence(parseInt(e.target.value))}
          className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-500"
          disabled={isLoading}
        />
      </div>

      {/* Button */}
      <div className="mb-3">
        <button
          onClick={handleCreateJob}
          disabled={isLoading}
          className="w-full px-4 py-2.5 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:bg-gray-400 disabled:cursor-not-allowed font-semibold text-sm transition-colors"
        >
          {isLoading ? "Processing..." : "Create Job"}
        </button>
      </div>

      {/* Estimate Display */}
      {estimatedCount !== null && estimatedCount > 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-3 text-xs">
          <div className="flex justify-between items-center">
            <span>
              <strong>{estimatedCount}</strong> restaurants estimated
            </span>
            <span className="text-gray-600">
              ~{estimatedTimeMinutes}s processing time
            </span>
          </div>
        </div>
      )}

      {/* Error Display */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-3">
          <p className="text-xs text-red-600">{error}</p>
        </div>
      )}

      {/* Progress Display */}
      {progress && jobMetadata && (
        <div className="bg-white rounded-lg shadow-md p-6 mt-6">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-lg font-bold text-gray-900">Job Progress</h3>
            <div className="flex items-center gap-2">
              <div
                className={`w-2 h-2 rounded-full ${
                  isConnected ? "bg-green-500" : "bg-red-500"
                }`}
              />
              <span className="text-xs text-gray-600">
                {isConnected ? "Live" : "Reconnecting..."}
              </span>
            </div>
          </div>

          {/* Status Badge */}
          <div className="mb-3">
            <span
              className={`inline-block px-2.5 py-1 rounded-full text-xs font-semibold ${
                progress.status === "completed"
                  ? "bg-green-100 text-green-800"
                  : progress.status === "failed"
                  ? "bg-red-100 text-red-800"
                  : "bg-blue-100 text-blue-800"
              }`}
            >
              {progress.status === "completed"
                ? "✓ COMPLETED"
                : progress.status === "failed"
                ? "✗ FAILED"
                : "⟳ PROCESSING"}
            </span>
          </div>

          {/* Progress Bar */}
          <div className="mb-3">
            <div className="flex justify-between text-xs font-medium mb-1">
              <span>Progress</span>
              <span className="text-blue-600">
                {progress.progress_percentage.toFixed(0)}%
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
              <div
                className={`h-2 rounded-full transition-all duration-300 ${
                  progress.status === "failed" ? "bg-red-500" : "bg-blue-500"
                }`}
                style={{ width: `${progress.progress_percentage}%` }}
              />
            </div>
          </div>

          {/* Compact Stats */}
          <div className="grid grid-cols-3 gap-2 text-center mb-3 bg-gray-50 rounded-lg p-3">
            <div>
              <p className="text-lg font-bold text-gray-900">
                {progress.total_restaurants}
              </p>
              <p className="text-xs text-gray-600">Total</p>
            </div>
            <div>
              <p className="text-lg font-bold text-blue-600">
                {progress.processed_restaurants}
              </p>
              <p className="text-xs text-gray-600">Processed</p>
            </div>
            <div>
              <p className="text-lg font-bold text-green-600">
                {progress.successful_contacts}
              </p>
              <p className="text-xs text-gray-600">With Contact</p>
            </div>
          </div>

          {/* View Results Button */}
          {progress.status === "completed" && (
            <button
              onClick={() => {
                window.location.href = `/territory/results/${jobMetadata.id}`;
              }}
              className="w-full px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 font-semibold text-sm transition-colors"
            >
              View Results on Map →
            </button>
          )}

          {/* Error Message */}
          {progress.status === "failed" && progress.error_message && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-2 mt-3">
              <p className="text-xs text-red-600">{progress.error_message}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

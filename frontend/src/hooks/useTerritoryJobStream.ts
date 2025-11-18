"use client";

import { useEffect, useState } from "react";

const BACKEND_API_BASE = process.env.NEXT_PUBLIC_BACKEND_URL
  ? `${process.env.NEXT_PUBLIC_BACKEND_URL}/api/territory-jobs`
  : "https://api.openingsignal.com/api/territory-jobs";

export interface JobProgress {
  job_id: string;
  status: "pending" | "processing" | "completed" | "failed" | "cancelled";
  progress_percentage: number;
  processed_restaurants: number;
  total_restaurants: number;
  successful_contacts: number;
  error_message: string | null;
  timestamp: string;
}

interface UseJobStreamReturn {
  progress: JobProgress | null;
  error: string | null;
  isComplete: boolean;
  isConnected: boolean;
}

/**
 * Custom hook for streaming territory job progress using Server-Sent Events (SSE)
 * @param jobId - The ID of the job to stream. Pass null to disable streaming.
 * @returns Object containing progress data, error state, and connection status
 */
export function useTerritoryJobStream(
  jobId: string | null
): UseJobStreamReturn {
  const [progress, setProgress] = useState<JobProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isComplete, setIsComplete] = useState(false);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    if (!jobId) {
      return;
    }

    let eventSource: EventSource | null = null;
    let reconnectAttempts = 0;
    const maxReconnectAttempts = 5;

    const connect = () => {
      try {
        setIsConnected(false);
        const streamUrl = `${BACKEND_API_BASE}/${jobId}/stream`;
        console.log("[Stream] Attempting to connect to:", streamUrl);
        eventSource = new EventSource(streamUrl);

        eventSource.onopen = () => {
          console.log("✅ Connected to job stream:", jobId);
          console.log("[Stream] Stream is active and listening for updates");
          setIsConnected(true);
          setError(null);
          reconnectAttempts = 0;
        };

        eventSource.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            console.log("[Stream] Received update:", data);

            // Check if the response contains an error
            if ("error" in data) {
              const errorData = data as any;
              console.error("[Stream] Error in stream data:", errorData.error);
              setError(errorData.error);
              setIsComplete(true);
              eventSource?.close();
              return;
            }

            // Valid progress update
            const progressData = data as JobProgress;
            console.log(
              `[Stream] Progress: ${progressData.progress_percentage}% - ${progressData.processed_restaurants}/${progressData.total_restaurants}`
            );
            setProgress(progressData);

            // Check if job reached terminal state
            if (
              progressData.status === "completed" ||
              progressData.status === "failed" ||
              progressData.status === "cancelled"
            ) {
              setIsComplete(true);
              eventSource?.close();
              setIsConnected(false);

              if (progressData.status === "failed") {
                setError(progressData.error_message || "Job failed");
              }

              console.log(`[Stream] Job ${progressData.status}:`, jobId);
              console.log("[Stream] Closing connection");
            }
          } catch (parseError) {
            console.error(
              "[Stream] Error parsing stream data:",
              parseError,
              "Raw data:",
              event.data
            );
            setError("Failed to parse stream data");
          }
        };

        eventSource.onerror = (err) => {
          console.error("[Stream] EventSource error:", err);
          console.error("[Stream] Ready state:", eventSource?.readyState);
          setIsConnected(false);

          // Attempt to reconnect with exponential backoff
          if (reconnectAttempts < maxReconnectAttempts) {
            const backoffMs = Math.pow(2, reconnectAttempts) * 1000;
            console.log(
              `[Stream] Reconnecting in ${backoffMs}ms (attempt ${
                reconnectAttempts + 1
              }/${maxReconnectAttempts})`
            );

            setTimeout(() => {
              reconnectAttempts++;
              connect();
            }, backoffMs);
          } else {
            console.error("[Stream] Max reconnection attempts reached");
            setError("Connection lost. Max reconnection attempts reached.");
            setIsComplete(true);
          }
        };
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : "Unknown error";
        console.error("[Stream] Failed to create EventSource:", errorMsg);
        console.error(
          "[Stream] This usually means the stream endpoint does not exist or is not accessible"
        );
        setError(errorMsg);
        setIsComplete(true);
      }
    };

    console.log(`[Stream] Starting connection for job: ${jobId}`);
    connect();

    // Cleanup function
    return () => {
      if (eventSource) {
        eventSource.close();
        setIsConnected(false);
      }
    };
  }, [jobId]);

  return { progress, error, isComplete, isConnected };
}

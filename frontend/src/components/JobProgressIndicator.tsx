"use client";

import { useJobStream } from "@/hooks/useJobStream";
import { X } from "lucide-react";
import { useState, useEffect } from "react";

interface JobProgressIndicatorProps {
  jobId: string;
  onDismiss?: () => void;
}

export function JobProgressIndicator({ jobId, onDismiss }: JobProgressIndicatorProps) {
  const { status, totalLeads, processedCount } = useJobStream(jobId);
  const [isDismissed, setIsDismissed] = useState(false);
  const [showEntryMessage, setShowEntryMessage] = useState(false);

  // Check for job context from territory job page
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("os_job_context");

      if (raw) {
        const ctx = JSON.parse(raw);

        if (ctx.jobId === jobId && ctx.status === "running") {
          setShowEntryMessage(true);
          // Auto-transition to normal display after 2s
          const timer = setTimeout(() => setShowEntryMessage(false), 2000);

          return () => clearTimeout(timer);
        }

        sessionStorage.removeItem("os_job_context");
      }
    } catch {}
  }, [jobId]);

  // Clean up sessionStorage once we've shown the entry message and it fades
  useEffect(() => {
    if (!showEntryMessage) {
      try { sessionStorage.removeItem("os_job_context"); } catch {}
    }
  }, [showEntryMessage]);

  // When job completes, remove jobId from the URL to keep it clean
  useEffect(() => {
    if (status === "completed") {
      const url = new URL(window.location.href);

      if (url.searchParams.has("jobId")) {
        url.searchParams.delete("jobId");
        window.history.replaceState({}, "", url.pathname + (url.search || ""));
      }
    }
  }, [status]);

  if (isDismissed || status === "completed") {
    return null;
  }

  const percent = totalLeads > 0 ? Math.round((processedCount / totalLeads) * 100) : 0;

  const handleDismiss = () => {
    setIsDismissed(true);
    onDismiss?.();
  };

  return (
    <div className="fixed top-4 right-4 z-50 bg-white rounded-lg shadow-xl border border-gray-200 p-4 w-80 animate-slideInDown">
      <div className="flex items-start justify-between mb-3">
        <div>
          <h3 className="font-semibold text-sm text-gray-900">
            {showEntryMessage ? "Continuing your territory search..." : "Processing Restaurants"}
          </h3>
          <p className="text-xs text-gray-500 mt-0.5">
            Job is running in the background
          </p>
        </div>
        <button
          onClick={handleDismiss}
          className="text-gray-400 hover:text-gray-600 transition-colors"
          aria-label="Dismiss"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="text-gray-600">Progress</span>
          <span className="font-mono font-semibold text-gray-900">
            {processedCount} / {totalLeads}
          </span>
        </div>

        <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
          <div
            className="bg-blue-600 h-full transition-all duration-500 ease-out"
            style={{ width: `${percent}%` }}
          />
        </div>

        <div className="flex items-center justify-between text-xs">
          <span className="text-gray-500">{percent}% complete</span>
          <span className={`font-medium ${
            status === "running" ? "text-blue-600" :
            status === "failed" ? "text-red-600" :
            "text-gray-600"
          }`}>
            {status.toUpperCase()}
          </span>
        </div>
      </div>

      {status === "running" && (
        <p className="text-xs text-gray-500 mt-3 pt-3 border-t border-gray-100">
          New restaurants will appear automatically as they&apos;re processed.
        </p>
      )}
    </div>
  );
}

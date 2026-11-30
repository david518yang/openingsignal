import { useEffect, useState } from "react";
import { getSupabaseClient } from "@/lib/supabase-client";

export interface LogEntry {
  message: string;
  agent_id: number;
  timestamp: string;
  status?: "info" | "success" | "warning" | "error";
}

export interface JobState {
  status: "loading" | "queued" | "running" | "completed" | "failed";
  totalLeads: number;
  processedCount: number;
  logs: { [key: number]: LogEntry[] };
}

export function useJobStream(jobId: string) {
  const [state, setState] = useState<JobState>({
    status: "loading",
    totalLeads: 0,
    processedCount: 0,
    logs: Object.fromEntries(Array.from({ length: 10 }, (_, i) => [i, []])),
  });

  useEffect(() => {
    if (!jobId) return;

    const supabase = getSupabaseClient();

    if (!supabase) return;

    // 1. Initial Status Check

    supabase
      .from("territory_jobs")
      .select("*")
      .eq("id", jobId)
      .single()

      .then(({ data, error }) => {
        if (error) {
          // Silently ignore if table doesn't exist yet (400 from PostgREST)
          const errorCode = (error as { code?: string }).code;

          if (
            errorCode === "PGRST116" ||
            error.message?.includes("does not exist") ||
            errorCode === "42P01"
          ) {
            return;
          }

          console.error("[JobStream] Error fetching initial status:", error);

          return;
        }

        if (data) {
          console.log("[JobStream] Initial status loaded:", data.status);

          const totalLeads =
            data.total_restaurants ??
            data.restaurant_count ??
            data.total ??
            0;

          const processedCount =
            (Array.isArray(data.restaurant_ids)
              ? data.restaurant_ids.length
              : data.processed_restaurants) ?? 0;

          setState((prev) => ({
            ...prev,
            status: data.status || prev.status,
            totalLeads,
            processedCount,
          }));
        }
      });

    // 2. Real-time Subscription

    const channel = supabase.channel(`job-logs:${jobId}`);

    channel

      .on("broadcast", { event: "log" }, ({ payload }) => {
        console.log("[JobStream] Received log:", payload);

        const agentId =
          typeof payload.agent_id === "number" ? payload.agent_id : 0;

        const severity =
          payload.type || payload.status || "info";

        const message =
          payload.message ||
          (payload.type === "restaurant_written"
            ? `Saved ${payload.name}`
            : payload.type || "Update");

        const logEntry: LogEntry = {
          message,
          agent_id: agentId,
          timestamp: payload.timestamp || new Date().toISOString(),
          status: severity,
        };

        setState((prev) => {
          const agentLogs = prev.logs[agentId] || [];

          return {
            ...prev,
            logs: {
              ...prev.logs,
              [agentId]: [...agentLogs, logEntry].slice(-50),
            },
          };
        });
      })

      .on("broadcast", { event: "discovery_complete" }, ({ payload }) => {
        console.log("[JobStream] Discovery complete:", payload);

        const totalLeads =
          typeof payload?.leads_to_process === "number"
            ? payload.leads_to_process
            : typeof payload?.count === "number"
            ? payload.count
            : typeof payload?.total_discovered === "number"
            ? payload.total_discovered
            : null;

        if (totalLeads !== null) {
          setState((prev) => ({ ...prev, totalLeads }));
        }
      })

      .on("broadcast", { event: "progress" }, ({ payload }) => {
        console.log("[JobStream] Progress update:", payload);

        setState((prev) => ({
          ...prev,
          processedCount:
            typeof payload?.processed === "number"
              ? payload.processed
              : prev.processedCount,
          totalLeads:
            typeof payload?.total === "number" ? payload.total : prev.totalLeads,
        }));
      })

      .on("broadcast", { event: "job_status" }, ({ payload }) => {
        console.log("[JobStream] Status update:", payload);

        setState((prev) => ({
          ...prev,
          status: payload.status || prev.status,
          totalLeads:
            typeof payload?.restaurant_count === "number"
              ? payload.restaurant_count
              : prev.totalLeads,
        }));

        if (payload.status === "completed") supabase.removeChannel(channel);
      })

      .subscribe((status) => {
        console.log("[JobStream] Subscription status:", status);
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [jobId]);

  return state;
}

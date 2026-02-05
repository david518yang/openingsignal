"use client";

import { motion, AnimatePresence } from "framer-motion";

interface LogEntry {
  message: string;
  timestamp: string;
  status?: "info" | "success" | "warning" | "error";
}

interface AgentCardProps {
  agentId: number;
  logs: LogEntry[];
  isActive: boolean;
  index: number;
}

export function AgentCard({ agentId, logs, isActive, index }: AgentCardProps) {
  const recentLogs = logs.slice(-6).reverse();

  const getRelativeTime = (timestamp: string): string => {
    try {
      const now = Date.now();
      const time = new Date(timestamp).getTime();
      if (isNaN(time)) return "now";

      const diff = Math.floor((now - time) / 1000);
      if (diff < 0) return "now";
      if (diff < 5) return "just now";
      if (diff < 60) return `${diff}s`;
      if (diff < 3600) return `${Math.floor(diff / 60)}m`;
      return new Date(time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    } catch {
      return "now";
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05, duration: 0.3 }}
      className="relative rounded-lg border border-border/50 bg-card overflow-hidden"
    >
      {/* Header */}
      <div className="px-3 py-2 border-b border-border/30 flex items-center justify-between bg-muted/30">
        <span className="text-xs font-medium text-muted-foreground">Agent {index + 1}</span>
        {isActive ? (
          <div className="flex items-center gap-1.5">
            <motion.div
              className="w-1.5 h-1.5 rounded-full bg-emerald-500"
              animate={{ opacity: [1, 0.5, 1] }}
              transition={{ duration: 1.5, repeat: Infinity }}
            />
            <span className="text-[10px] text-emerald-600 dark:text-emerald-400">Active</span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5">
            <div className="w-1.5 h-1.5 rounded-full bg-muted-foreground/30" />
            <span className="text-[10px] text-muted-foreground/50">Idle</span>
          </div>
        )}
      </div>

      {/* Log Feed */}
      <div className="p-2.5 min-h-[140px] max-h-[180px] overflow-hidden">
        {recentLogs.length === 0 ? (
          <div className="flex items-center justify-center h-full text-muted-foreground/40 text-xs">
            {isActive ? "Starting..." : "Waiting..."}
          </div>
        ) : (
          <div className="space-y-1">
            <AnimatePresence mode="popLayout">
              {recentLogs.map((log, idx) => (
                <motion.div
                  key={`${log.timestamp}-${idx}`}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1 - idx * 0.2, x: 0 }}
                  exit={{ opacity: 0, x: 10 }}
                  transition={{ duration: 0.2 }}
                  className="flex items-start gap-1.5 text-[10px]"
                >
                  <span
                    className={`w-1 h-1 rounded-full mt-1 flex-shrink-0 ${
                      log.status === "error"
                        ? "bg-red-500"
                        : log.status === "warning"
                        ? "bg-yellow-500"
                        : log.status === "success"
                        ? "bg-emerald-500"
                        : "bg-primary/60"
                    }`}
                  />
                  <span className="text-foreground/70 flex-1 line-clamp-1 leading-tight">
                    {log.message}
                  </span>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>
    </motion.div>
  );
}

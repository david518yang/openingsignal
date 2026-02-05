"use client";

import { motion } from "framer-motion";
import { CheckCircle2, Loader2, AlertCircle, Clock, Zap } from "lucide-react";

interface ProgressHeaderProps {
  processed: number;
  total: number;
  status: "creating" | "running" | "completed" | "failed";
  elapsedTime: string;
  estimatedRemaining: string | null;
  restaurantsPerMinute: number;
}

export function ProgressHeader({
  processed,
  total,
  status,
  elapsedTime,
  estimatedRemaining,
  restaurantsPerMinute,
}: ProgressHeaderProps) {
  const percentage = total > 0 ? Math.round((processed / total) * 100) : 0;

  const getStatusBadge = () => {
    switch (status) {
      case "completed":
        return (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30">
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            <span className="font-semibold text-sm text-emerald-500">Complete</span>
          </div>
        );
      case "failed":
        return (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-destructive/10 border border-destructive/20">
            <AlertCircle className="w-4 h-4 text-destructive" />
            <span className="font-semibold text-sm text-destructive">Failed</span>
          </div>
        );
      case "creating":
        return (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 border border-primary/20">
            <Loader2 className="w-4 h-4 text-primary animate-spin" />
            <span className="font-semibold text-sm text-primary">Starting...</span>
          </div>
        );
      default:
        return (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 border border-primary/20">
            <Loader2 className="w-4 h-4 text-primary animate-spin" />
            <span className="font-semibold text-sm text-primary">Running</span>
          </div>
        );
    }
  };

  return (
    <div className="rounded-lg border border-border/50 bg-card p-5">
      {/* Top Row: Title and Status */}
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-lg font-bold text-foreground">
            Territory Search
          </h1>
          <p className="text-muted-foreground text-sm">
            {status === "completed"
              ? "Research complete"
              : status === "creating"
              ? "Initializing..."
              : "Discovering restaurants"}
          </p>
        </div>
        {getStatusBadge()}
      </div>

      {/* Progress Bar */}
      <div className="mb-5">
        <div className="flex justify-between text-sm mb-2">
          <span className="font-medium text-foreground">
            {status === "completed" ? "All processed" : "Processing..."}
          </span>
          <span className="text-muted-foreground font-mono text-xs">
            {processed.toLocaleString()} / {total.toLocaleString()} ({percentage}%)
          </span>
        </div>
        <div className="w-full bg-secondary rounded-full h-2 overflow-hidden">
          <motion.div
            className="h-full bg-primary rounded-full"
            initial={{ width: 0 }}
            animate={{ width: `${percentage}%` }}
            transition={{ duration: 0.5, ease: "easeOut" }}
          />
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-muted/50 rounded-lg p-3">
          <div className="flex items-center gap-1.5 text-muted-foreground text-xs mb-1">
            <Clock className="w-3 h-3" />
            <span>Elapsed</span>
          </div>
          <p className="font-mono font-semibold text-foreground">{elapsedTime}</p>
        </div>

        {estimatedRemaining && status === "running" && (
          <div className="bg-muted/50 rounded-lg p-3">
            <div className="flex items-center gap-1.5 text-muted-foreground text-xs mb-1">
              <Clock className="w-3 h-3" />
              <span>ETA</span>
            </div>
            <p className="font-mono font-semibold text-foreground">{estimatedRemaining}</p>
          </div>
        )}

        <div className="bg-muted/50 rounded-lg p-3">
          <div className="flex items-center gap-1.5 text-muted-foreground text-xs mb-1">
            <Zap className="w-3 h-3" />
            <span>Speed</span>
          </div>
          <p className="font-mono font-semibold text-foreground">
            {restaurantsPerMinute.toFixed(1)}/min
          </p>
        </div>

        <div className="bg-primary/10 rounded-lg p-3">
          <div className="flex items-center gap-1.5 text-primary/70 text-xs mb-1">
            <CheckCircle2 className="w-3 h-3" />
            <span>Found</span>
          </div>
          <p className="font-mono font-semibold text-primary">{processed.toLocaleString()}</p>
        </div>
      </div>
    </div>
  );
}

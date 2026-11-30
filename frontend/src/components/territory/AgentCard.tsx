"use client";

import { useMemo, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Check, X, Loader2 } from "lucide-react";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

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

type SourceStatus = "pending" | "loading" | "done" | "error";

interface SourceState {
  key: string;
  label: string;
  icon: string;
  status: SourceStatus;
  note?: string;
}

interface RestaurantState {
  name: string;
  sources: SourceState[];
  status: "researching" | "done" | "error";
  completionTime?: string;
  errorMessage?: string;
}

// ---------------------------------------------------------------------------
// Source check definitions
// ---------------------------------------------------------------------------

const SOURCE_CHECKS: { key: string; label: string; icon: string; pattern: RegExp }[] = [
  { key: "zoning", label: "Zoning", icon: "📍", pattern: /Checking address zoning/i },
  { key: "location", label: "Location", icon: "🗺️", pattern: /Checking location|Looking up location/i },
  { key: "health", label: "Health", icon: "🏥", pattern: /Checking health records/i },
  { key: "liquor", label: "Liquor", icon: "🍷", pattern: /Checking liquor licenses/i },
  { key: "registration", label: "Biz Reg", icon: "📋", pattern: /Checking business registration/i },
  { key: "permits", label: "Permits", icon: "🏗️", pattern: /Checking permits/i },
  { key: "openings", label: "Openings", icon: "🔍", pattern: /Searching for opening announcements/i },
  { key: "web", label: "Web/Social", icon: "🌐", pattern: /Searching for website & social/i },
  { key: "analysis", label: "Analysis", icon: "🤖", pattern: /Analyzing collected information/i },
];

// Map result messages back to the source they belong to
const NOTE_PATTERNS: { sourceKey: string; pattern: RegExp; extract: (m: RegExpMatchArray) => string }[] = [
  { sourceKey: "zoning", pattern: /Address is (.+)/i, extract: (m) => m[1] },
  { sourceKey: "location", pattern: /Location[:\s]+(.+)/i, extract: (m) => m[1] },
];

function freshSources(): SourceState[] {
  return SOURCE_CHECKS.map((s) => ({
    key: s.key,
    label: s.label,
    icon: s.icon,
    status: "pending" as SourceStatus,
  }));
}

// ---------------------------------------------------------------------------
// Log → RestaurantState[] parser
// ---------------------------------------------------------------------------

function parseLogs(logs: LogEntry[]): RestaurantState[] {
  const restaurants: RestaurantState[] = [];
  let current: RestaurantState | null = null;

  for (const log of logs) {
    const msg = log.message;

    // -- New restaurant group --
    const researchMatch = msg.match(/^Researching[:\s]+(.+)/i);

    if (researchMatch) {
      current = {
        name: researchMatch[1].trim(),
        sources: freshSources(),
        status: "researching",
      };
      restaurants.push(current);
      continue;
    }

    if (!current) continue;

    // -- Research complete --
    const completeMatch = msg.match(/research complete\s*\(([^)]+)\)/i);

    if (completeMatch) {
      current.completionTime = completeMatch[1].trim();
      current.status = "done";

      // Mark all remaining loading/pending as done
      for (const src of current.sources) {
        if (src.status === "loading" || src.status === "pending") {
          src.status = "done";
        }
      }

      continue;
    }

    // -- Error --
    if (log.status === "error" || /Database write failed/i.test(msg)) {
      current.status = "error";
      current.errorMessage = msg;

      // Mark any loading source as error
      for (const src of current.sources) {
        if (src.status === "loading") {
          src.status = "error";
        }
      }

      continue;
    }

    // -- Source trigger match --
    let matched = false;

    for (const check of SOURCE_CHECKS) {
      if (check.pattern.test(msg)) {
        // Mark any previously-loading source as done (sequential processing)
        for (const src of current.sources) {
          if (src.status === "loading") {
            src.status = "done";
          }
        }

        // Set this source to loading
        const src = current.sources.find((s) => s.key === check.key);

        if (src) {
          src.status = "loading";
        }

        matched = true;
        break;
      }
    }

    if (matched) continue;

    // -- Result / note extraction --
    for (const np of NOTE_PATTERNS) {
      const m = msg.match(np.pattern);

      if (m) {
        const src = current.sources.find((s) => s.key === np.sourceKey);

        if (src) {
          src.note = np.extract(m);
        }

        break;
      }
    }
  }

  return restaurants;
}

// ---------------------------------------------------------------------------
// Subcomponents
// ---------------------------------------------------------------------------

function SourceIndicator({ source }: { source: SourceState }) {
  return (
    <div
      className={`flex items-center gap-1 text-[10px] leading-tight ${
        source.status === "pending" ? "text-muted-foreground/40" : "text-foreground/80"
      }`}
    >
      <span className="w-4 text-center flex-shrink-0">{source.icon}</span>
      <span className="truncate flex-1">{source.label}</span>
      <span className="w-3.5 h-3.5 flex items-center justify-center flex-shrink-0">
        {source.status === "loading" && (
          <Loader2 className="w-3 h-3 animate-spin text-yellow-500" />
        )}
        {source.status === "done" && (
          <Check className="w-3 h-3 text-emerald-500" />
        )}
        {source.status === "error" && (
          <X className="w-3 h-3 text-red-500" />
        )}
      </span>
    </div>
  );
}

function ActiveRestaurantCard({ restaurant }: { restaurant: RestaurantState }) {
  const borderColor =
    restaurant.status === "error"
      ? "border-red-500/40"
      : restaurant.status === "done"
      ? "border-emerald-500/40"
      : "border-yellow-500/40";

  // Split sources: first 8 in 2-col grid, analysis centered below
  const gridSources = restaurant.sources.filter((s) => s.key !== "analysis");
  const analysisSrc = restaurant.sources.find((s) => s.key === "analysis");

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -4 }}
      transition={{ duration: 0.25 }}
      className={`rounded-md border ${borderColor} bg-muted/20 p-2`}
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-[11px] font-semibold text-foreground truncate flex-1">
          {restaurant.name}
        </span>
        {restaurant.status === "researching" && (
          <span className="text-[9px] text-yellow-600 dark:text-yellow-400 ml-1 flex-shrink-0">⏳</span>
        )}
        {restaurant.status === "done" && restaurant.completionTime && (
          <span className="text-[9px] text-emerald-600 dark:text-emerald-400 ml-1 flex-shrink-0">
            {restaurant.completionTime}
          </span>
        )}
        {restaurant.status === "error" && (
          <span className="text-[9px] text-red-500 ml-1 flex-shrink-0">Error</span>
        )}
      </div>

      {/* Source grid: 2 columns */}
      <div className="grid grid-cols-2 gap-x-2 gap-y-0.5">
        {gridSources.map((src) => (
          <SourceIndicator key={src.key} source={src} />
        ))}
      </div>

      {/* Analysis row centered */}
      {analysisSrc && (
        <div className="mt-0.5 flex justify-center">
          <div className="w-1/2">
            <SourceIndicator source={analysisSrc} />
          </div>
        </div>
      )}
    </motion.div>
  );
}

function CompletedRestaurantLine({ restaurant }: { restaurant: RestaurantState }) {
  const isError = restaurant.status === "error";

  return (
    <div className="flex items-center gap-1 text-[10px] leading-tight px-1">
      {isError ? (
        <X className="w-3 h-3 text-red-500 flex-shrink-0" />
      ) : (
        <Check className="w-3 h-3 text-emerald-500 flex-shrink-0" />
      )}
      <span className="truncate flex-1 text-muted-foreground">{restaurant.name}</span>
      {restaurant.completionTime && (
        <span className="text-[9px] text-muted-foreground/60 flex-shrink-0">
          {restaurant.completionTime}
        </span>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export function AgentCard({ agentId, logs, isActive, index }: AgentCardProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  const restaurants = useMemo(() => parseLogs(logs), [logs]);

  // Split into completed vs active
  const completed = restaurants.slice(0, -1).filter((r) => r.status !== "researching");
  const lastRestaurant = restaurants.length > 0 ? restaurants[restaurants.length - 1] : null;
  // If the last restaurant is still researching, it's the active one; otherwise it's completed
  const activeRestaurant = lastRestaurant?.status === "researching" ? lastRestaurant : null;

  const allCompleted = activeRestaurant
    ? completed
    : [...completed, ...(lastRestaurant ? [lastRestaurant] : [])];

  // Auto-scroll
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs.length]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05, duration: 0.3 }}
      className="relative rounded-lg border border-border/50 bg-card overflow-hidden h-full flex flex-col"
    >
      {/* Header */}
      <div className="px-3 py-2 border-b border-border/30 flex items-center justify-between bg-muted/30 flex-shrink-0">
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

      {/* Content area */}
      <div ref={scrollRef} className="p-2 flex-1 overflow-y-auto min-h-0">
        {restaurants.length === 0 && logs.length === 0 ? (
          <div className="flex items-center justify-center h-full text-muted-foreground/40 text-xs">
            {isActive ? "Starting..." : "Waiting..."}
          </div>
        ) : restaurants.length === 0 && logs.length > 0 ? (
          /* Fallback: show raw log messages when parseLogs can't extract restaurants */
          <div className="space-y-0.5">
            {logs.slice(-20).map((log, idx) => (
              <div
                key={idx}
                className={`text-[10px] leading-tight truncate ${
                  log.status === "error"
                    ? "text-red-400"
                    : log.status === "success"
                    ? "text-emerald-400"
                    : "text-muted-foreground/70"
                }`}
              >
                {log.message}
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-1">
            {/* Completed restaurant lines */}
            {allCompleted.length > 0 && (
              <div className="space-y-0.5 mb-1.5">
                {allCompleted.map((r, idx) => (
                  <CompletedRestaurantLine key={`${r.name}-${idx}`} restaurant={r} />
                ))}
              </div>
            )}

            {/* Active restaurant card */}
            <AnimatePresence mode="wait">
              {activeRestaurant && (
                <ActiveRestaurantCard
                  key={activeRestaurant.name}
                  restaurant={activeRestaurant}
                />
              )}
            </AnimatePresence>
          </div>
        )}
      </div>
    </motion.div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  ChevronDown,
  Clock,
  Loader2,
  MapPin,
  TrendingUp,
} from "lucide-react";
import { useJobStream } from "@/hooks/useJobStream";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

function ProgressBar({ value }: { value: number }) {
  return (
    <div className="h-3 w-full overflow-hidden rounded-full bg-slate-200">
      <div
        className="h-full rounded-full bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 transition-all duration-500 ease-out"
        style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
      />
    </div>
  );
}

function SkeletonLine({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-md bg-slate-200", className)} />;
}

export default function JobStatusPage({
  params,
}: {
  params: { jobId: string };
}) {
  const router = useRouter();
  const { status, totalLeads, processedCount, logs } = useJobStream(params.jobId);
  const didRedirectRef = useRef(false);
  const [expandedAgent, setExpandedAgent] = useState<number | null>(null);

  const handleGoToMap = () => {
    router.push(`/restaurantmap?jobId=${params.jobId}`);
  };

  useEffect(() => {
    if (didRedirectRef.current) return;

    if (status !== "completed") return;
    didRedirectRef.current = true;
    router.replace(`/restaurantmap?jobId=${params.jobId}`);
  }, [status, router, params.jobId]);

  const percent = totalLeads > 0 ? Math.round((processedCount / totalLeads) * 100) : 0;

  const statusAppearance =
    status === "completed"
      ? {
          label: "Completed",
          badge: "success" as const,
          icon: <CheckCircle2 className="h-5 w-5" />,
        }
      : status === "running"
        ? {
            label: "In Progress",
            badge: "default" as const,
            icon: <Loader2 className="h-5 w-5 animate-spin" />,
          }
        : status === "failed"
          ? {
              label: "Failed",
              badge: "destructive" as const,
              icon: <AlertCircle className="h-5 w-5" />,
          }
        : status === "queued"
          ? {
              label: "Queued",
              badge: "warning" as const,
              icon: <Clock className="h-5 w-5" />,
          }
        : {
            label: "Loading",
            badge: "secondary" as const,
            icon: <Loader2 className="h-5 w-5 animate-spin" />,
          };

  const allLogs = Object.values(logs)
    .flat()
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 5);

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_right,rgba(14,165,233,0.12),transparent_34%),linear-gradient(180deg,#f8fafc_0%,#f8fafc_42%,#eff6ff_100%)] p-4 md:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <Card className="overflow-hidden border-slate-200 bg-white shadow-xl">
          <CardHeader className="border-b border-slate-100 bg-gradient-to-b from-slate-50 to-white p-6 md:p-8">
            <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
              <div>
                <CardTitle className="text-3xl font-semibold tracking-tight text-slate-900">
                  Territory Search
                </CardTitle>
                <p className="mt-2 text-sm text-slate-600 md:text-base">
                  Finding restaurants in your territory
                </p>
              </div>
              <Badge variant={statusAppearance.badge} className="gap-2 px-3 py-1.5 text-sm">
                {statusAppearance.icon}
                {statusAppearance.label}
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="space-y-6 p-6 md:p-8">
            <div className="grid gap-4 md:grid-cols-3">
              <Card className="border-sky-200 bg-gradient-to-br from-sky-50 to-sky-100/50 shadow-sm">
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <div className="rounded-xl bg-sky-600 p-3 text-white shadow-sm">
                      <Building2 className="h-6 w-6" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-sky-700">
                        Restaurants Found
                      </p>
                      <p className="text-2xl font-bold text-sky-950">
                        {totalLeads}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="border-emerald-200 bg-gradient-to-br from-emerald-50 to-emerald-100/50 shadow-sm">
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <div className="rounded-xl bg-emerald-600 p-3 text-white shadow-sm">
                      <CheckCircle2 className="h-6 w-6" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-emerald-700">
                        Processed
                      </p>
                      <p className="text-2xl font-bold text-emerald-950">
                        {processedCount}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="border-violet-200 bg-gradient-to-br from-violet-50 to-violet-100/50 shadow-sm">
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <div className="rounded-xl bg-violet-600 p-3 text-white shadow-sm">
                      <TrendingUp className="h-6 w-6" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-violet-700">
                        Progress
                      </p>
                      <p className="text-2xl font-bold text-violet-950">
                        {percent}%
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-700">
                  Overall Progress
                </span>
                <span className="text-sm font-semibold text-sky-700">
                  {processedCount} of {totalLeads}
                </span>
              </div>
              <ProgressBar value={percent} />
            </div>

            {processedCount > 0 && (
              <Button
                onClick={handleGoToMap}
                className="h-12 w-full gap-3 bg-gradient-to-r from-sky-600 to-blue-700 text-white shadow-lg shadow-sky-600/20 transition hover:from-sky-700 hover:to-blue-800"
              >
                <MapPin className="h-5 w-5" />
                <span>
                  View {processedCount} Restaurant
                  {processedCount !== 1 ? "s" : ""} on Map
                </span>
                {status !== "completed" && (
                  <span className="rounded-full bg-white/20 px-2 py-1 text-xs font-medium">
                    Live updates continue
                  </span>
                )}
              </Button>
            )}
          </CardContent>
        </Card>

        {allLogs.length > 0 ? (
          <Card className="border-slate-200 bg-white shadow-sm">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <Clock className="h-5 w-5 text-sky-600" />
                <CardTitle className="text-xl text-slate-900">
                  Recent Activity
                </CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {allLogs.map((log, i) => (
                <div
                  key={i}
                  className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3"
                >
                  <div className="mt-0.5 flex-shrink-0">
                    {log.status === "error" ? (
                      <AlertCircle className="h-4 w-4 text-rose-500" />
                    ) : log.status === "warning" ? (
                      <AlertCircle className="h-4 w-4 text-amber-500" />
                    ) : log.status === "success" ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    ) : (
                      <div className="h-4 w-4 rounded-full bg-sky-500" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p
                      className={cn(
                        "text-sm",
                        log.status === "error"
                          ? "text-rose-700"
                          : log.status === "warning"
                            ? "text-amber-700"
                            : "text-slate-700"
                      )}
                    >
                      {log.message}
                    </p>
                    <div className="mt-1 flex items-center gap-2">
                      <span className="text-xs text-slate-500">
                        {new Date(log.timestamp).toLocaleTimeString()}
                      </span>
                      <span className="text-xs font-medium text-sky-700">
                        Agent {log.agent_id}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        ) : (
          <Card className="border-slate-200 bg-white shadow-sm">
            <CardContent className="space-y-3 p-6">
              <SkeletonLine className="h-5 w-40" />
              <SkeletonLine className="h-20 w-full" />
            </CardContent>
          </Card>
        )}

        <Card className="border-slate-200 bg-white shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-xl text-slate-900">
              Processing Details
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-2">
              {[0, 1, 2, 3].map((agentId) => {
                const agentLogs = logs[agentId] || [];
                const isExpanded = expandedAgent === agentId;

                return (
                  <Card
                    key={agentId}
                    className="overflow-hidden border-slate-200 transition-colors hover:border-sky-300"
                  >
                    <button
                      onClick={() =>
                        setExpandedAgent(isExpanded ? null : agentId)
                      }
                      className="flex w-full items-center justify-between gap-4 bg-gradient-to-r from-slate-50 to-white p-4 text-left transition-colors hover:from-sky-50 hover:to-sky-50/60"
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-sky-600 font-bold text-white shadow-sm">
                          {agentId}
                        </div>
                        <div>
                          <p className="font-semibold text-slate-900">
                            Agent {agentId}
                          </p>
                          <p className="text-xs text-slate-500">
                            {agentLogs.length} events
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {agentLogs.length > 0 && (
                          <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                        )}
                        <ChevronDown
                          className={cn(
                            "h-5 w-5 text-slate-400 transition-transform",
                            isExpanded && "rotate-180"
                          )}
                        />
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="border-t border-slate-200 bg-white p-4">
                        <div className="space-y-2">
                          {agentLogs.length > 0 ? (
                            agentLogs.map((log, index) => (
                              <div
                                key={index}
                                className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2"
                              >
                                <p className="text-sm text-slate-700">
                                  {log.message}
                                </p>
                                <p className="mt-1 text-xs text-slate-500">
                                  {new Date(log.timestamp).toLocaleTimeString()}
                                </p>
                              </div>
                            ))
                          ) : (
                            <p className="text-sm text-slate-500">
                              No events yet.
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

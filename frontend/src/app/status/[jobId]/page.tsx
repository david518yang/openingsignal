"use client";

import React from 'react';
import { useJobStream } from '@/hooks/useJobStream';
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, MapPin, Clock, AlertCircle, Loader2, Building2, TrendingUp } from "lucide-react";

export default function JobStatusPage({ params }: { params: { jobId: string } }) {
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

  // Calculate percentage
  const percent = totalLeads > 0 ? Math.round((processedCount / totalLeads) * 100) : 0;

  // Get status color and icon
  const getStatusDisplay = () => {
    switch (status) {
      case "completed":
        return {
          color: "text-green-600",
          bg: "bg-green-50",
          border: "border-green-200",
          icon: <CheckCircle2 className="w-6 h-6" />,
          label: "Completed"
        };
      case "running":
        return {
          color: "text-blue-600",
          bg: "bg-blue-50",
          border: "border-blue-200",
          icon: <Loader2 className="w-6 h-6 animate-spin" />,
          label: "In Progress"
        };
      case "failed":
        return {
          color: "text-red-600",
          bg: "bg-red-50",
          border: "border-red-200",
          icon: <AlertCircle className="w-6 h-6" />,
          label: "Failed"
        };
      case "queued":
        return {
          color: "text-yellow-600",
          bg: "bg-yellow-50",
          border: "border-yellow-200",
          icon: <Clock className="w-6 h-6" />,
          label: "Queued"
        };
      default:
        return {
          color: "text-gray-600",
          bg: "bg-gray-50",
          border: "border-gray-200",
          icon: <Loader2 className="w-6 h-6 animate-spin" />,
          label: "Loading"
        };
    }
  };

  const statusDisplay = getStatusDisplay();

  // Get recent activity across all agents
  const allLogs = Object.values(logs).flat().sort((a, b) =>
    new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  ).slice(0, 5);

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50/30 p-4 md:p-8">
      <div className="max-w-6xl mx-auto space-y-6">

        {/* Header */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 md:p-8">
          <div className="flex items-start justify-between mb-6">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 mb-2">Territory Search</h1>
              <p className="text-gray-600">Finding restaurants in your territory</p>
            </div>
            <div className={`flex items-center gap-2 px-4 py-2 rounded-full ${statusDisplay.bg} ${statusDisplay.border} border`}>
              <span className={statusDisplay.color}>{statusDisplay.icon}</span>
              <span className={`font-semibold ${statusDisplay.color}`}>{statusDisplay.label}</span>
            </div>
          </div>

          {/* Progress Stats */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div className="bg-gradient-to-br from-blue-50 to-blue-100/50 rounded-xl p-4 border border-blue-200">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-blue-600 rounded-lg">
                  <Building2 className="w-6 h-6 text-white" />
                </div>
                <div>
                  <p className="text-sm text-blue-600 font-medium">Restaurants Found</p>
                  <p className="text-2xl font-bold text-blue-900">{totalLeads}</p>
                </div>
              </div>
            </div>

            <div className="bg-gradient-to-br from-green-50 to-green-100/50 rounded-xl p-4 border border-green-200">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-green-600 rounded-lg">
                  <CheckCircle2 className="w-6 h-6 text-white" />
                </div>
                <div>
                  <p className="text-sm text-green-600 font-medium">Processed</p>
                  <p className="text-2xl font-bold text-green-900">{processedCount}</p>
                </div>
              </div>
            </div>

            <div className="bg-gradient-to-br from-purple-50 to-purple-100/50 rounded-xl p-4 border border-purple-200">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-purple-600 rounded-lg">
                  <TrendingUp className="w-6 h-6 text-white" />
                </div>
                <div>
                  <p className="text-sm text-purple-600 font-medium">Progress</p>
                  <p className="text-2xl font-bold text-purple-900">{percent}%</p>
                </div>
              </div>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="mb-6">
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm font-medium text-gray-700">Overall Progress</span>
              <span className="text-sm font-semibold text-blue-600">{processedCount} of {totalLeads}</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
              <div
                className="bg-gradient-to-r from-blue-500 to-blue-600 h-full transition-all duration-500 ease-out rounded-full"
                style={{ width: `${percent}%` }}
              />
            </div>
          </div>

          {/* Action Button */}
          {processedCount > 0 && (
            <button
              onClick={handleGoToMap}
              className="w-full bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white font-semibold py-4 px-6 rounded-xl transition-all duration-200 flex items-center justify-center gap-3 shadow-lg hover:shadow-xl"
            >
              <MapPin className="w-5 h-5" />
              <span>View {processedCount} Restaurant{processedCount !== 1 ? 's' : ''} on Map</span>
              {status !== "completed" && (
                <span className="text-xs bg-white/20 px-2 py-1 rounded-full">
                  Live updates continue
                </span>
              )}
            </button>
          )}
        </div>

        {/* Recent Activity */}
        {allLogs.length > 0 && (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6">
            <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
              <Clock className="w-5 h-5 text-blue-600" />
              Recent Activity
            </h2>
            <div className="space-y-3">
              {allLogs.map((log, i) => (
                <div
                  key={i}
                  className="flex items-start gap-3 p-3 bg-gray-50 rounded-lg border border-gray-100"
                >
                  <div className="flex-shrink-0 mt-0.5">
                    {log.status === 'error' ? (
                      <AlertCircle className="w-4 h-4 text-red-500" />
                    ) : log.status === 'warning' ? (
                      <AlertCircle className="w-4 h-4 text-yellow-500" />
                    ) : log.status === 'success' ? (
                      <CheckCircle2 className="w-4 h-4 text-green-500" />
                    ) : (
                      <div className="w-4 h-4 rounded-full bg-blue-500" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm ${
                      log.status === 'error'
                        ? 'text-red-700'
                        : log.status === 'warning'
                          ? 'text-yellow-700'
                          : 'text-gray-700'
                    }`}>
                      {log.message}
                    </p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-xs text-gray-500">
                        {new Date(log.timestamp).toLocaleTimeString()}
                      </span>
                      <span className="text-xs text-blue-600 font-medium">
                        Agent {log.agent_id}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Agent Details (Expandable) */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6">
          <h2 className="text-xl font-bold text-gray-900 mb-4">Processing Details</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[0, 1, 2, 3].map(agentId => {
              const agentLogs = logs[agentId] || [];
              const isExpanded = expandedAgent === agentId;
              const recentLog = agentLogs[agentLogs.length - 1];

              return (
                <div
                  key={agentId}
                  className="border border-gray-200 rounded-xl overflow-hidden hover:border-blue-300 transition-colors"
                >
                  <button
                    onClick={() => setExpandedAgent(isExpanded ? null : agentId)}
                    className="w-full p-4 flex items-center justify-between bg-gradient-to-r from-gray-50 to-white hover:from-blue-50 hover:to-blue-50/50 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-blue-600 flex items-center justify-center text-white font-bold">
                        {agentId}
                      </div>
                      <div className="text-left">
                        <p className="font-semibold text-gray-900">Agent {agentId}</p>
                        <p className="text-xs text-gray-500">{agentLogs.length} events</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {agentLogs.length > 0 && (
                        <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                      )}
                      <svg
                        className={`w-5 h-5 text-gray-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                      </svg>
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="p-4 bg-gray-50 border-t border-gray-200 max-h-64 overflow-y-auto">
                      {agentLogs.length === 0 ? (
                        <p className="text-sm text-gray-500 italic">No activity yet...</p>
                      ) : (
                        <div className="space-y-2">
                          {agentLogs.slice(-10).reverse().map((log, i) => (
                            <div key={i} className="text-xs">
                              <span className="text-gray-400">
                                {new Date(log.timestamp).toLocaleTimeString()}
                              </span>
                              {' '}
                              <span className={
                                log.status === 'error'
                                  ? 'text-red-600'
                                  : log.status === 'warning'
                                    ? 'text-yellow-700'
                                    : 'text-gray-700'
                              }>
                                {log.message}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Info Box */}
        {status === "running" && (
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex items-start gap-3">
            <Loader2 className="w-5 h-5 text-blue-600 animate-spin flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-blue-900">
                Your search is running in the background
              </p>
              <p className="text-sm text-blue-700 mt-1">
                You can safely navigate away from this page. We'll continue finding and enriching restaurant data for your territory.
              </p>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}

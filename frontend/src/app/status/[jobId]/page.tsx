"use client";

import React from 'react';
import { useJobStream } from '@/hooks/useJobStream';
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

export default function JobStatusPage({ params }: { params: { jobId: string } }) {
  const router = useRouter();
  const { status, totalLeads, processedCount, logs } = useJobStream(params.jobId);
  const didRedirectRef = useRef(false);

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
  // Avoid division by zero
  const percent = totalLeads > 0 ? Math.round((processedCount / totalLeads) * 100) : 0;

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 bg-gray-50 min-h-screen">
      
      {/* 1. Header & Progress Bar */}
      <div className="bg-white p-6 rounded-xl shadow border">
        <div className="flex justify-between items-start mb-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Job Status: {status.toUpperCase()}</h1>
            {processedCount > 0 && (
              <p className="text-sm text-gray-600 mt-1">
                We've found some restaurants! You can view them now while we continue processing.
              </p>
            )}
          </div>
          <div className="text-right">
            <div className="text-3xl font-mono font-bold text-blue-600">
              {processedCount} <span className="text-gray-400 text-lg">/ {totalLeads}</span>
            </div>
            <div className="text-xs text-gray-500 uppercase tracking-wide">
              Restaurants Processed
            </div>
          </div>
        </div>

        {/* The Bar */}
        <div className="w-full bg-gray-200 rounded-full h-4 overflow-hidden mb-4">
          <div
            className="bg-blue-600 h-full transition-all duration-500 ease-out"
            style={{ width: `${percent}%` }}
          />
        </div>

        {/* Go to Map Button */}
        {processedCount > 0 && (
          <button
            onClick={handleGoToMap}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 px-4 rounded-lg transition-colors duration-200 flex items-center justify-center gap-2"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
            </svg>
            View Results on Map
            {status !== "completed" && <span className="text-xs opacity-80">(Job continues in background)</span>}
          </button>
        )}
      </div>

      {/* 2. The 4 Agent Log Windows */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 h-[600px]">
        {[0, 1, 2, 3].map(agentId => (
          <div key={agentId} className="flex flex-col border border-gray-800 rounded-lg bg-black text-green-400 font-mono text-xs shadow-lg overflow-hidden">
            {/* Window Title */}
            <div className="bg-gray-900 px-3 py-2 border-b border-gray-800 flex justify-between items-center">
              <span>Agent #{agentId}</span>
              {/* Show a dot if this agent has recent activity */}
              <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"/>
            </div>

            {/* Scrollable Logs */}
            <div className="flex-1 overflow-y-auto p-4 space-y-1">
              {logs[agentId].length === 0 && (
                <div className="text-gray-600 italic">Initializing agent...</div>
              )}
              
              {logs[agentId].map((log, i) => (
                <div key={i} className="break-words">
                  <span className="opacity-50 mr-2">[{new Date(log.timestamp).toLocaleTimeString()}]</span>
                  <span className={
                    log.status === 'error' ? 'text-red-500' : 
                    // log.status === 'success' ? 'text-blue-400' : 
                    'text-gray-300'
                  }>
                    {log.message}
                  </span>
                </div>
              ))}
              {/* Dummy element to auto-scroll to bottom */}
              <div ref={el => el?.scrollIntoView({ behavior: "smooth" })} />
            </div>
          </div>
        ))}
      </div>

    </div>
  );
}

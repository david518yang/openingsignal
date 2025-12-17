"use client";

import React from 'react';
import { useJobStream } from '@/hooks/useJobStream';
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

export default function JobStatusPage({ params }: { params: { jobId: string } }) {
  const router = useRouter();
  const { status, totalLeads, processedCount, logs } = useJobStream(params.jobId);
  const didRedirectRef = useRef(false);

  useEffect(() => {
    if (didRedirectRef.current) return;
    if (status !== "completed") return;
    didRedirectRef.current = true;
    router.replace("/restaurantmap");
  }, [status, router]);

  // Calculate percentage
  // Avoid division by zero
  const percent = totalLeads > 0 ? Math.round((processedCount / totalLeads) * 100) : 0;

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 bg-gray-50 min-h-screen">
      
      {/* 1. Header & Progress Bar */}
      <div className="bg-white p-6 rounded-xl shadow border">
        <div className="flex justify-between mb-4">
          <h1 className="text-2xl font-bold text-gray-900">Job Status: {status.toUpperCase()}</h1>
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
        <div className="w-full bg-gray-200 rounded-full h-4 overflow-hidden">
          <div 
            className="bg-blue-600 h-full transition-all duration-500 ease-out" 
            style={{ width: `${percent}%` }}
          />
        </div>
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

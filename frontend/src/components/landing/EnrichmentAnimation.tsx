"use client";

import { Users } from "lucide-react";

export default function EnrichmentAnimation() {
  return (
    <div className="w-full max-w-xs sm:max-w-md rounded-lg bg-white border border-slate-200 shadow-sm overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
        <div>
          <p className="font-semibold text-slate-900 text-base">Coastal Brewing Co</p>
          <p className="text-xs text-slate-400">2847 Ocean Ave, Santa Monica</p>
        </div>
        <div className="flex items-center gap-1 text-emerald-600 bg-emerald-50 px-2 py-1 rounded">
          <Users className="w-3.5 h-3.5" />
          <span className="text-xs font-medium">2 contacts</span>
        </div>
      </div>

      {/* Contacts Grid */}
      <div className="p-2 sm:p-3">
        <div className="grid grid-cols-2 gap-2 sm:gap-3">
          {/* Contact 1 - David Park */}
          <div className="border border-slate-100 rounded p-2 sm:p-3">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <div className="w-7 h-7 sm:w-9 sm:h-9 rounded bg-slate-800 flex items-center justify-center text-white font-mono text-[10px] sm:text-xs shrink-0">
                DP
              </div>
              <div className="min-w-0">
                <p className="font-medium text-slate-900 text-xs sm:text-sm">David Park</p>
                <p className="text-[10px] sm:text-xs text-slate-400">Owner</p>
              </div>
            </div>
            <div className="mt-1.5 sm:mt-2 pt-1.5 sm:pt-2 border-t border-slate-100 space-y-0.5 sm:space-y-1">
              <div className="flex items-center justify-between text-[10px] sm:text-xs">
                <span className="text-slate-400">Phone</span>
                <span className="font-mono text-slate-700">(310) 555-0147</span>
              </div>
              <div className="flex items-center justify-between text-[10px] sm:text-xs">
                <span className="text-slate-400">Email</span>
                <span className="font-mono text-slate-700 truncate ml-1">d.park@coastal.co</span>
              </div>
            </div>
          </div>

          {/* Contact 2 - Sarah Chen */}
          <div className="border border-slate-100 rounded p-2 sm:p-3">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <div className="w-7 h-7 sm:w-9 sm:h-9 rounded bg-emerald-700 flex items-center justify-center text-white font-mono text-[10px] sm:text-xs shrink-0">
                SC
              </div>
              <div className="min-w-0">
                <p className="font-medium text-slate-900 text-xs sm:text-sm">Sarah Chen</p>
                <p className="text-[10px] sm:text-xs text-slate-400 truncate">General Manager</p>
              </div>
            </div>
            <div className="mt-1.5 sm:mt-2 pt-1.5 sm:pt-2 border-t border-slate-100 space-y-0.5 sm:space-y-1">
              <div className="flex items-center justify-between text-[10px] sm:text-xs">
                <span className="text-slate-400">Phone</span>
                <span className="font-mono text-slate-700">(310) 555-0293</span>
              </div>
              <div className="flex items-center justify-between text-[10px] sm:text-xs">
                <span className="text-slate-400">Email</span>
                <span className="font-mono text-slate-700 truncate ml-1">s.chen@coastal.co</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

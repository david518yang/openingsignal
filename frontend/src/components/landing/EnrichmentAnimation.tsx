"use client";

import { Users } from "lucide-react";

export default function EnrichmentAnimation() {
  return (
    <div className="w-full max-w-md rounded-lg bg-white border border-slate-200 shadow-sm overflow-hidden">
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
      <div className="p-3">
        <div className="grid grid-cols-2 gap-3">
          {/* Contact 1 - David Park */}
          <div className="border border-slate-100 rounded p-3">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded bg-slate-800 flex items-center justify-center text-white font-mono text-xs">
                DP
              </div>
              <div>
                <p className="font-medium text-slate-900 text-sm">David Park</p>
                <p className="text-xs text-slate-400">Owner</p>
              </div>
            </div>
            <div className="mt-2 pt-2 border-t border-slate-100 space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">Phone</span>
                <span className="font-mono text-slate-700">(310) 555-0147</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">Email</span>
                <span className="font-mono text-slate-700">d.park@coastal.co</span>
              </div>
            </div>
          </div>

          {/* Contact 2 - Sarah Chen */}
          <div className="border border-slate-100 rounded p-3">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded bg-emerald-700 flex items-center justify-center text-white font-mono text-xs">
                SC
              </div>
              <div>
                <p className="font-medium text-slate-900 text-sm">Sarah Chen</p>
                <p className="text-xs text-slate-400">General Manager</p>
              </div>
            </div>
            <div className="mt-2 pt-2 border-t border-slate-100 space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">Phone</span>
                <span className="font-mono text-slate-700">(310) 555-0293</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">Email</span>
                <span className="font-mono text-slate-700">s.chen@coastal.co</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

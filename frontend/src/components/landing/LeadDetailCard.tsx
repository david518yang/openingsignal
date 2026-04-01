"use client";

import { Check, Circle } from "lucide-react";

export default function LeadDetailCard() {
  return (
    <div className="w-full max-w-xl lg:max-w-2xl rounded-2xl bg-white border border-slate-200 shadow-lg shadow-slate-900/5 overflow-hidden">
      {/* Header */}
      <div className="px-6 py-5 border-b border-slate-100">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-lg font-semibold text-slate-900">Coastal Brewing Co</p>
            <p className="text-sm text-slate-400">2847 Ocean Ave, Santa Monica</p>
          </div>
          <div className="text-right">
            <p className="text-sm font-medium text-slate-900">May-Jun 2026</p>
            <p className="text-xs text-slate-400">Est. Opening</p>
          </div>
        </div>
        {/* Timeline */}
        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-0">
          <div className="flex items-center gap-3 sm:flex-col sm:items-center sm:gap-1.5 sm:flex-1">
            <div className="w-6 h-6 rounded-full bg-emerald-500 flex items-center justify-center shrink-0">
              <Check className="w-3.5 h-3.5 text-white" />
            </div>
            <div className="flex flex-col sm:items-center">
              <span className="text-xs sm:text-[10px] text-slate-600 font-medium sm:text-center leading-tight">Business Registration</span>
              <span className="text-[10px] sm:text-[8px] text-slate-400">1 year ago</span>
            </div>
          </div>
          <div className="hidden sm:block flex-1 h-0.5 bg-emerald-500 mt-3 -mx-1" />
          <div className="flex items-center gap-3 sm:flex-col sm:items-center sm:gap-1.5 sm:flex-1">
            <div className="w-6 h-6 rounded-full bg-emerald-500 flex items-center justify-center shrink-0">
              <Check className="w-3.5 h-3.5 text-white" />
            </div>
            <div className="flex flex-col sm:items-center">
              <span className="text-xs sm:text-[10px] text-slate-600 font-medium sm:text-center leading-tight">Building Permit</span>
              <span className="text-[10px] sm:text-[8px] text-slate-400">7 mo ago</span>
            </div>
          </div>
          <div className="hidden sm:block flex-1 h-0.5 bg-emerald-500 mt-3 -mx-1" />
          <div className="flex items-center gap-3 sm:flex-col sm:items-center sm:gap-1.5 sm:flex-1">
            <div className="w-6 h-6 rounded-full bg-emerald-500 flex items-center justify-center shrink-0">
              <Check className="w-3.5 h-3.5 text-white" />
            </div>
            <div className="flex flex-col sm:items-center">
              <span className="text-xs sm:text-[10px] text-slate-600 font-medium sm:text-center leading-tight">Health Inspection</span>
              <span className="text-[10px] sm:text-[8px] text-slate-400">12 days ago</span>
            </div>
          </div>
          <div className="hidden sm:block flex-1 h-0.5 bg-amber-400 mt-3 -mx-1" />
          <div className="flex items-center gap-3 sm:flex-col sm:items-center sm:gap-1.5 sm:flex-1">
            <div className="w-6 h-6 rounded-full bg-amber-400 flex items-center justify-center shrink-0">
              <Circle className="w-2.5 h-2.5 text-white fill-white" />
            </div>
            <div className="flex flex-col sm:items-center">
              <span className="text-xs sm:text-[10px] text-slate-600 font-medium sm:text-center leading-tight">Alcohol License</span>
              <span className="text-[10px] sm:text-[8px] text-slate-400">9 days ago</span>
            </div>
          </div>
          <div className="hidden sm:block flex-1 h-0.5 bg-slate-200 mt-3 -mx-1" />
          <div className="flex items-center gap-3 sm:flex-col sm:items-center sm:gap-1.5 sm:flex-1">
            <div className="w-6 h-6 rounded-full bg-slate-200 flex items-center justify-center shrink-0">
              <Circle className="w-2.5 h-2.5 text-slate-400" />
            </div>
            <div className="flex flex-col sm:items-center">
              <span className="text-xs sm:text-[10px] text-slate-400 font-medium sm:text-center leading-tight">Grand Opening</span>
              <span className="text-[10px] sm:text-[8px] text-slate-400">&mdash;</span>
            </div>
          </div>
        </div>
      </div>

      {/* Details */}
      <div className="px-6 py-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
          <div>
            <p className="text-xs text-slate-400">Business Entity</p>
            <p className="text-sm text-slate-900">Coastal Brewing Co LLC</p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Concept</p>
            <p className="text-sm text-slate-900">Brewery / Restaurant</p>
          </div>
        </div>
        <div>
          <p className="text-xs text-slate-400">Building Permit Value</p>
          <p className="text-sm text-slate-900">$85,000 - Tenant Improvement & Ventilation (Hood) Installation</p>
        </div>
        <div>
          <div className="flex items-center gap-2">
            <p className="text-xs text-slate-400">Alcohol License</p>
            <span className="text-[10px] font-medium text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded">PENDING</span>
          </div>
          <p className="text-sm text-slate-900">Type 47 - ON-SALE GENERAL EATING PLACE</p>
        </div>
      </div>
    </div>
  );
}

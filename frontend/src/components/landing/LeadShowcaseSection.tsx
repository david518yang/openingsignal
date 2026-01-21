"use client";

import { Check, Circle } from "lucide-react";

export default function LeadShowcaseSection() {
  return (
    <section className="py-12 sm:py-16 px-4 sm:px-8">
      <div className="max-w-5xl mx-auto">
        <div className="text-center mb-8">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-2">Lead Intelligence</p>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Everything you need to close
          </h2>
        </div>

        {/* Lead Card */}
        <div className="max-w-xl mx-auto">
          <div className="rounded-lg border border-slate-200 bg-white shadow-sm overflow-hidden">
            {/* Header */}
            <div className="px-5 py-4 border-b border-slate-100">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-semibold text-slate-900">Sakura Kitchen</h3>
                  <p className="text-sm text-slate-400">4827 Melrose Ave, Los Angeles</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-medium text-slate-900">Apr-May 2026</p>
                  <p className="text-xs text-slate-400">Est. Opening</p>
                </div>
              </div>

              {/* Timeline */}
              <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-0.5">
                <div className="flex items-center gap-3 sm:flex-col sm:items-center sm:gap-1">
                  <div className="w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center shrink-0">
                    <Check className="w-3 h-3 text-white" />
                  </div>
                  <span className="text-xs sm:text-[8px] text-slate-700 font-medium sm:whitespace-nowrap sm:text-center leading-tight">Business Registration</span>
                </div>
                <div className="hidden sm:block flex-1 h-0.5 bg-emerald-500 -mt-6" />
                <div className="flex items-center gap-3 sm:flex-col sm:items-center sm:gap-1">
                  <div className="w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center shrink-0">
                    <Check className="w-3 h-3 text-white" />
                  </div>
                  <span className="text-xs sm:text-[8px] text-slate-700 font-medium sm:whitespace-nowrap sm:text-center leading-tight">Building Permit</span>
                </div>
                <div className="hidden sm:block flex-1 h-0.5 bg-emerald-500 -mt-6" />
                <div className="flex items-center gap-3 sm:flex-col sm:items-center sm:gap-1">
                  <div className="w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center shrink-0">
                    <Check className="w-3 h-3 text-white" />
                  </div>
                  <span className="text-xs sm:text-[8px] text-slate-700 font-medium sm:whitespace-nowrap sm:text-center leading-tight">Health Inspection</span>
                </div>
                <div className="hidden sm:block flex-1 h-0.5 bg-emerald-500 -mt-6" />
                <div className="flex items-center gap-3 sm:flex-col sm:items-center sm:gap-1">
                  <div className="w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center shrink-0">
                    <Check className="w-3 h-3 text-white" />
                  </div>
                  <span className="text-xs sm:text-[8px] text-slate-700 font-medium sm:whitespace-nowrap sm:text-center leading-tight">Alcohol License</span>
                </div>
                <div className="hidden sm:block flex-1 h-0.5 bg-slate-200 -mt-6" />
                <div className="flex items-center gap-3 sm:flex-col sm:items-center sm:gap-1">
                  <div className="w-5 h-5 rounded-full bg-slate-200 flex items-center justify-center shrink-0">
                    <Circle className="w-2 h-2 text-slate-400" />
                  </div>
                  <span className="text-xs sm:text-[8px] text-slate-500 font-medium sm:whitespace-nowrap sm:text-center leading-tight">Grand Opening</span>
                </div>
              </div>
            </div>

            {/* Details */}
            <div className="px-5 py-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                <div>
                  <p className="text-xs text-slate-400">Entity</p>
                  <p className="text-sm text-slate-900">Sakura Kitchen LLC</p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Concept</p>
                  <p className="text-sm text-slate-900">Fast Casual Japanese</p>
                </div>
              </div>
              <div>
                <p className="text-xs text-slate-400">Building Permit</p>
                <p className="text-sm text-slate-900">$125,000 - Commercial Kitchen Buildout</p>
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-xs text-slate-400">Alcohol License</p>
                  <span className="text-[10px] font-medium text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded">APPROVED</span>
                </div>
                <p className="text-sm text-slate-900">Type 41 - ON-SALE BEER AND WINE</p>
              </div>
            </div>

            {/* Contact */}
            <div className="px-5 py-4 bg-slate-50 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center text-white font-medium">
                    MC
                  </div>
                  <div>
                    <p className="font-medium text-slate-900">Michael Chen</p>
                    <p className="text-sm text-slate-500">Owner</p>
                  </div>
                </div>
                <span className="text-sm text-slate-700">(323) 555-0892</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

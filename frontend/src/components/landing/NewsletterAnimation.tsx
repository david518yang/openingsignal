"use client";

import {
  Building2,
  ShieldCheck,
  Wine,
  Hammer,
  Globe,
  MapPin,
  Phone,
  TrendingUp,
  Instagram,
  Star,
} from "lucide-react";

const leads = [
  {
    name: "Ararat Kitchen",
    address: "328 N Brand Blvd, Glendale",
    type: "Armenian Cuisine",
    stage: "Build-Out",
    stageColor: "bg-amber-100 text-amber-700 border-amber-200",
    estimate: "May 2026",
    signalStrength: "Developing",
    strengthColor: "bg-emerald-100 text-emerald-700 border-emerald-200",
    contact: "Ara M.",
    phone: "(818) 555-0312",
    signals: [
      { icon: Building2, label: "SOS Filed", color: "text-emerald-600", bg: "bg-emerald-50", border: "border-emerald-200" },
      { icon: Hammer, label: "$175K Permit", color: "text-amber-600", bg: "bg-amber-50", border: "border-amber-200" },
      { icon: Wine, label: "ABC Pending", color: "text-purple-600", bg: "bg-purple-50", border: "border-purple-200" },
      { icon: Instagram, label: "@ararat.la", color: "text-pink-600", bg: "bg-pink-50", border: "border-pink-200" },
    ],
    detail: "Kitchen build-out in progress, hood install scheduled",
  },
  {
    name: "Yunomi Handroll",
    address: "3224 Glendale Blvd, Atwater",
    type: "Handroll Bar",
    stage: "Permit",
    stageColor: "bg-sky-100 text-sky-700 border-sky-200",
    estimate: "Apr 2026",
    signalStrength: "Imminent",
    strengthColor: "bg-emerald-100 text-emerald-700 border-emerald-200",
    contact: "Kenji T.",
    phone: "(323) 555-0198",
    signals: [
      { icon: Building2, label: "SOS Filed", color: "text-emerald-600", bg: "bg-emerald-50", border: "border-emerald-200" },
      { icon: Wine, label: "Type 47 Pending", color: "text-purple-600", bg: "bg-purple-50", border: "border-purple-200" },
      { icon: ShieldCheck, label: "Inspection Scheduled", color: "text-emerald-600", bg: "bg-emerald-50", border: "border-emerald-200" },
      { icon: Instagram, label: "@yunomi.la", color: "text-pink-600", bg: "bg-pink-50", border: "border-pink-200" },
      { icon: Globe, label: "yunomi.com", color: "text-slate-500", bg: "bg-slate-50", border: "border-slate-200" },
    ],
    detail: "Expansion from existing location, liquor license in review",
  },
  {
    name: "Sage & Ember",
    address: "1401 N Central Ave, Glendale",
    type: "Farm-to-Table",
    stage: "Inspection",
    stageColor: "bg-emerald-100 text-emerald-700 border-emerald-200",
    estimate: "Apr 2026",
    signalStrength: "Ready",
    strengthColor: "bg-emerald-200 text-emerald-800 border-emerald-300",
    contact: "Lisa R.",
    phone: "(818) 555-0274",
    signals: [
      { icon: Building2, label: "SOS Filed", color: "text-emerald-600", bg: "bg-emerald-50", border: "border-emerald-200" },
      { icon: Hammer, label: "Permit Complete", color: "text-emerald-600", bg: "bg-emerald-50", border: "border-emerald-200" },
      { icon: ShieldCheck, label: "Health Grade A", color: "text-emerald-600", bg: "bg-emerald-50", border: "border-emerald-200" },
      { icon: Wine, label: "ABC Active", color: "text-emerald-600", bg: "bg-emerald-50", border: "border-emerald-200" },
      { icon: Star, label: "Yelp 4.5", color: "text-amber-600", bg: "bg-amber-50", border: "border-amber-200" },
      { icon: Instagram, label: "@sageandember", color: "text-pink-600", bg: "bg-pink-50", border: "border-pink-200" },
    ],
    detail: "All permits cleared, grand opening marketing started",
  },
];

export default function NewsletterAnimation() {
  return (
    <div className="w-full max-w-3xl rounded-2xl bg-[#F3F5F7] p-3 sm:p-4 lg:p-5 shadow-lg shadow-slate-900/5 border border-slate-200">
      {/* Header */}
      <div className="text-center mb-3 sm:mb-4 py-2">
        <p className="text-sm sm:text-base lg:text-lg font-bold text-[#132238] tracking-tight">
          OpeningSignal Weekly Digest
        </p>
        <p className="text-[9px] sm:text-[11px] lg:text-xs text-[#7B8798] mt-0.5">
          12 new pre-opening opportunities in Glendale &middot; Week of Mar 24
        </p>
      </div>

      {/* Lead Cards */}
      <div className="space-y-2.5 sm:space-y-3">
        {leads.map((lead) => (
          <div
            key={lead.name}
            className="rounded-xl bg-white border border-[#DDE4EA] px-3.5 py-2.5 sm:px-5 sm:py-3.5 lg:px-6 lg:py-4"
          >
            {/* Row 1: Name + badges — spread across full width */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap min-w-0">
                <p className="text-xs sm:text-sm lg:text-base font-bold text-[#132238] leading-tight">
                  {lead.name}
                </p>
                <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[8px] sm:text-[9px] lg:text-[10px] font-bold leading-none ${lead.stageColor}`}>
                  {lead.stage}
                </span>
                <span className={`inline-flex items-center gap-0.5 rounded-full border px-2 py-0.5 text-[8px] sm:text-[9px] lg:text-[10px] font-semibold ${lead.strengthColor}`}>
                  <TrendingUp className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                  {lead.signalStrength}
                </span>
              </div>
              <span className="shrink-0 rounded-full bg-[#FBF4E5] border border-[#EFD8A7] px-2 py-0.5 text-[8px] sm:text-[9px] lg:text-[10px] font-bold text-[#9C6A0B] leading-none whitespace-nowrap">
                Est. {lead.estimate}
              </span>
            </div>

            {/* Row 2: Address + type + detail */}
            <div className="flex items-center gap-1.5 sm:gap-2 mt-1.5 sm:mt-2 text-[9px] sm:text-[10px] lg:text-[11px] text-[#7B8798]">
              <MapPin className="w-3 h-3 shrink-0" />
              <span className="truncate">{lead.address}</span>
              <span className="text-[#DDE4EA] shrink-0">&middot;</span>
              <span className="shrink-0">{lead.type}</span>
              <span className="text-[#DDE4EA] shrink-0">&middot;</span>
              <span className="text-slate-500 truncate">{lead.detail}</span>
            </div>

            {/* Row 3: Evidence sources */}
            <div className="flex items-center gap-1 sm:gap-1.5 flex-wrap mt-2 sm:mt-2.5">
              {lead.signals.map((signal) => {
                const Icon = signal.icon;
                return (
                  <span
                    key={signal.label}
                    className={`inline-flex items-center gap-0.5 sm:gap-1 rounded-full border ${signal.bg} ${signal.border} px-1.5 sm:px-2 py-0.5 text-[8px] sm:text-[9px] lg:text-[10px] font-medium ${signal.color}`}
                  >
                    <Icon className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                    {signal.label}
                  </span>
                );
              })}
            </div>

            {/* Row 4: Contact — separated, full width */}
            <div className="flex items-center gap-2 sm:gap-3 mt-2 sm:mt-2.5 pt-2 sm:pt-2.5 border-t border-[#E7EDF2]">
              <span className="text-[9px] sm:text-[10px] lg:text-[11px] font-bold text-[#132238]">
                {lead.contact}
              </span>
              <span className="inline-flex items-center gap-1 text-[9px] sm:text-[10px] lg:text-[11px] text-emerald-700 font-medium">
                <Phone className="w-3 h-3" />
                {lead.phone}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* More leads indicator */}
      <div className="flex items-center justify-center gap-1.5 mt-3 sm:mt-4">
        <span className="w-1.5 h-1.5 rounded-full bg-[#DDE4EA]" />
        <span className="w-1.5 h-1.5 rounded-full bg-[#DDE4EA]" />
        <span className="w-1.5 h-1.5 rounded-full bg-[#DDE4EA]" />
        <span className="text-[9px] sm:text-[10px] lg:text-[11px] text-[#7B8798] ml-1">
          +9 more leads this week
        </span>
      </div>
    </div>
  );
}

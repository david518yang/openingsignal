"use client";

import {
  HardHat,
  Building2,
  HeartPulse,
  Wine,
  MapPin,
  Instagram,
  Star,
  Building,
} from "lucide-react";
import { useMemo } from "react";

export default function SignalSourcesSection() {
  const signals = useMemo(
    () => [
      {
        icon: HardHat,
        type: "Building Permit",
        business: "Sakura Kitchen",
        data: "Permit #B24-08742",
        detail: "Commercial kitchen: $125K",
        date: "Issued Jan 15, 2025",
        color: "border-amber-500",
        bgColor: "bg-amber-50",
        iconBg: "bg-amber-500",
      },
      {
        icon: Building2,
        type: "Business Filing",
        business: "Horizon Bistro LLC",
        data: "Entity #202503847291",
        detail: "Domestic LLC - Active",
        date: "Filed Feb 3, 2025",
        color: "border-slate-500",
        bgColor: "bg-slate-50",
        iconBg: "bg-slate-500",
      },
      {
        icon: HeartPulse,
        type: "Health Dept",
        business: "Taco Libre",
        data: "Facility #FA0092847",
        detail: "Plan check approved",
        date: "Scheduled Mar 10, 2025",
        color: "border-emerald-500",
        bgColor: "bg-emerald-50",
        iconBg: "bg-emerald-500",
      },
      {
        icon: Wine,
        type: "ABC License",
        business: "The Wine Bar",
        data: "Type 47 - On-Sale General",
        detail: "App #628491 pending",
        date: "Filed Dec 20, 2024",
        color: "border-purple-500",
        bgColor: "bg-purple-50",
        iconBg: "bg-purple-500",
      },
      {
        icon: MapPin,
        type: "Google Maps",
        business: "Noodle House",
        data: "8742 Wilshire Blvd",
        detail: "Category: Restaurant",
        date: "Added Jan 28, 2025",
        color: "border-red-500",
        bgColor: "bg-red-50",
        iconBg: "bg-red-500",
      },
      {
        icon: Instagram,
        type: "Instagram",
        business: "@horizonbistro_la",
        data: '"Grand opening March 15th!"',
        detail: "3,847 followers",
        date: "Posted 2 days ago",
        color: "border-pink-500",
        bgColor: "bg-pink-50",
        iconBg: "bg-pink-500",
      },
      {
        icon: Star,
        type: "Yelp",
        business: "Craft Burger Co",
        data: "4521 Venice Blvd",
        detail: "Coming Soon • Burgers",
        date: "Listed Jan 22, 2025",
        color: "border-orange-500",
        bgColor: "bg-orange-50",
        iconBg: "bg-orange-500",
      },
      {
        icon: Building,
        type: "Lease Signed",
        business: "3829 Pico Blvd",
        data: "2,400 sq ft restaurant",
        detail: "Former: Marco's Pizza",
        date: "Signed Jan 5, 2025",
        color: "border-blue-500",
        bgColor: "bg-blue-50",
        iconBg: "bg-blue-500",
      },
    ],
    []
  );

  const SignalCard = ({ signal }: { signal: (typeof signals)[0] }) => (
    <div className="shrink-0 w-[240px]">
      <div className="flex flex-col rounded-lg border border-slate-200 bg-white shadow-sm overflow-hidden h-full">
        {/* Header */}
        <div className="px-3 py-2 border-b border-slate-100 flex items-center gap-2">
          <div className={`w-5 h-5 rounded ${signal.iconBg} flex items-center justify-center`}>
            <signal.icon className="w-3 h-3 text-white" />
          </div>
          <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
            {signal.type}
          </span>
        </div>

        {/* Content */}
        <div className="px-3 py-2.5 flex-1">
          <p className="font-medium text-slate-900 text-xs">{signal.business}</p>
          <p className="text-slate-600 text-[11px] mt-1 font-mono">{signal.data}</p>
          <p className="text-slate-400 text-[10px] mt-0.5">{signal.detail}</p>
        </div>

        {/* Footer */}
        <div className="px-3 py-1.5 bg-slate-50 border-t border-slate-100">
          <p className="text-slate-400 text-[10px]">{signal.date}</p>
        </div>
      </div>
    </div>
  );

  return (
    <section className="py-12 sm:py-16 px-4 sm:px-8">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-8">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-2">Data Pipeline</p>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Aggregating signals from many sources
          </h2>
        </div>

        {/* Marquee container */}
        <div className="relative overflow-hidden">
          {/* Gradient fade edges */}
          <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 sm:w-32 bg-gradient-to-r from-[#d4d7dd] to-transparent" />
          <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 sm:w-32 bg-gradient-to-l from-[#d4d7dd] to-transparent" />

          {/* Scrolling track */}
          <div className="animate-os-marquee-slow flex w-max will-change-transform">
            {/* First set */}
            <div className="flex gap-3 pr-3">
              {signals.map((signal) => (
                <SignalCard key={signal.type} signal={signal} />
              ))}
            </div>

            {/* Duplicate set for seamless loop */}
            <div className="flex gap-3 pr-3" aria-hidden="true">
              {signals.map((signal) => (
                <SignalCard key={`${signal.type}-dup`} signal={signal} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

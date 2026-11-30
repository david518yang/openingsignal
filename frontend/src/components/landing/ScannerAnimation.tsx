"use client";

import { useState, useEffect, useRef } from "react";
import {
  Building2,
  Hammer,
  ShieldCheck,
  Wine,
  MapPin,
  TrendingUp,
} from "lucide-react";

const counties = [
  {
    name: "LA County",
    signals: [
      { name: "Businesses", icon: Building2, count: 47, color: "text-amber-600", bg: "bg-amber-50", border: "border-amber-200" },
      { name: "Permits", icon: Hammer, count: 31, color: "text-slate-600", bg: "bg-slate-50", border: "border-slate-200" },
      { name: "Inspections", icon: ShieldCheck, count: 23, color: "text-emerald-600", bg: "bg-emerald-50", border: "border-emerald-200" },
      { name: "Licenses", icon: Wine, count: 18, color: "text-purple-600", bg: "bg-purple-50", border: "border-purple-200" },
    ],
  },
  {
    name: "Orange County",
    signals: [
      { name: "Businesses", icon: Building2, count: 28, color: "text-amber-600", bg: "bg-amber-50", border: "border-amber-200" },
      { name: "Permits", icon: Hammer, count: 19, color: "text-slate-600", bg: "bg-slate-50", border: "border-slate-200" },
      { name: "Inspections", icon: ShieldCheck, count: 14, color: "text-emerald-600", bg: "bg-emerald-50", border: "border-emerald-200" },
      { name: "Licenses", icon: Wine, count: 11, color: "text-purple-600", bg: "bg-purple-50", border: "border-purple-200" },
    ],
  },
  {
    name: "San Diego County",
    signals: [
      { name: "Businesses", icon: Building2, count: 35, color: "text-amber-600", bg: "bg-amber-50", border: "border-amber-200" },
      { name: "Permits", icon: Hammer, count: 22, color: "text-slate-600", bg: "bg-slate-50", border: "border-slate-200" },
      { name: "Inspections", icon: ShieldCheck, count: 17, color: "text-emerald-600", bg: "bg-emerald-50", border: "border-emerald-200" },
      { name: "Licenses", icon: Wine, count: 13, color: "text-purple-600", bg: "bg-purple-50", border: "border-purple-200" },
    ],
  },
];

function useCountUp(target: number, duration = 600) {
  const [value, setValue] = useState(0);
  const rafRef = useRef<number>(0);
  const startRef = useRef<number | null>(null);
  const prevTarget = useRef(target);

  useEffect(() => {
    const from = prevTarget.current !== target ? 0 : value;
    prevTarget.current = target;
    startRef.current = null;

    const animate = (ts: number) => {
      if (startRef.current === null) startRef.current = ts;
      const elapsed = ts - startRef.current;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(from + (target - from) * eased));

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(animate);
      }
    };

    rafRef.current = requestAnimationFrame(animate);

    return () => cancelAnimationFrame(rafRef.current);
  }, [target, duration]);

  return value;
}

function AnimatedCount({ target, color }: { target: number; color: string }) {
  const display = useCountUp(target, 700);

  return (
    <p className={`text-2xl sm:text-3xl font-mono font-bold ${color} tabular-nums`}>
      {display}
    </p>
  );
}

export default function ScannerAnimation() {
  const [countyIndex, setCountyIndex] = useState(0);
  const [isFlipping, setIsFlipping] = useState(false);

  useEffect(() => {
    const interval = setInterval(() => {
      setIsFlipping(true);
      setTimeout(() => {
        setCountyIndex((prev) => (prev + 1) % counties.length);
      }, 250);
      setTimeout(() => {
        setIsFlipping(false);
      }, 500);
    }, 3000);

    return () => clearInterval(interval);
  }, []);

  const county = counties[countyIndex];
  const total = county.signals.reduce((sum, s) => sum + s.count, 0);

  return (
    <div className="w-full max-w-xl lg:max-w-2xl rounded-2xl bg-white border border-slate-200 shadow-lg shadow-slate-900/5 overflow-hidden">
      {/* Header */}
      <div className="px-5 sm:px-6 py-4 border-b border-slate-100 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center">
            <MapPin className="w-4 h-4 text-emerald-600" />
          </div>
          <div style={{ perspective: "400px" }}>
            <span
              className="text-base font-semibold text-slate-800 block transition-transform duration-250 ease-in-out"
              style={{
                transformStyle: "preserve-3d",
                transform: isFlipping ? "rotateX(90deg)" : "rotateX(0deg)",
                transformOrigin: "center center",
              }}
            >
              {county.name}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1.5 text-emerald-600 bg-emerald-50 rounded-full px-3 py-1 border border-emerald-200">
          <TrendingUp className="w-3.5 h-3.5" />
          <span className="text-xs font-semibold font-mono">+{total} this week</span>
        </div>
      </div>

      {/* Signal Grid */}
      <div className="p-4 sm:p-5">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {county.signals.map((signal) => {
            const Icon = signal.icon;

            return (
              <div
                key={signal.name}
                className={`rounded-xl ${signal.bg} border ${signal.border} p-3 sm:p-4 text-center`}
              >
                <div className="flex justify-center mb-2">
                  <Icon className={`w-5 h-5 ${signal.color}`} strokeWidth={1.5} />
                </div>
                <AnimatedCount target={signal.count} color={signal.color} />
                <p className="text-[10px] sm:text-xs text-slate-500 font-medium uppercase tracking-wide mt-1">
                  {signal.name}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

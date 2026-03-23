"use client";

import { useState, useEffect, useRef } from "react";

const counties = [
  {
    name: "LA County",
    signals: [
      { name: "Businesses\nregistered", count: 47, color: "text-amber-600" },
      { name: "Building\nPermits", count: 31, color: "text-slate-600" },
      { name: "Health\nInspections", count: 23, color: "text-emerald-600" },
      { name: "Alcohol\nLicense\nApplications", count: 18, color: "text-purple-600" },
    ],
  },
  {
    name: "Orange County",
    signals: [
      { name: "Businesses\nregistered", count: 28, color: "text-amber-600" },
      { name: "Building\nPermits", count: 19, color: "text-slate-600" },
      { name: "Health\nInspections", count: 14, color: "text-emerald-600" },
      { name: "Alcohol\nLicense\nApplications", count: 11, color: "text-purple-600" },
    ],
  },
  {
    name: "San Diego County",
    signals: [
      { name: "Businesses\nregistered", count: 35, color: "text-amber-600" },
      { name: "Building\nPermits", count: 22, color: "text-slate-600" },
      { name: "Health\nInspections", count: 17, color: "text-emerald-600" },
      { name: "Alcohol\nLicense\nApplications", count: 13, color: "text-purple-600" },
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
      // ease-out cubic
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
    <p className={`text-3xl sm:text-4xl font-mono font-bold ${color} tabular-nums`}>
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
    <div className="w-full max-w-xl lg:max-w-2xl bg-white border border-black/10 shadow-[0_1px_3px_rgba(0,0,0,0.05)] overflow-hidden">
      <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
        <div style={{ perspective: '400px' }}>
          <span
            className="text-base font-semibold text-slate-800 block transition-transform duration-250 ease-in-out"
            style={{
              transformStyle: 'preserve-3d',
              transform: isFlipping ? 'rotateX(90deg)' : 'rotateX(0deg)',
              transformOrigin: 'center center',
            }}
          >
            {county.name}
          </span>
        </div>
        <span className="text-sm font-mono text-emerald-600">
          +{total} signals this week
        </span>
      </div>
      <div className="px-6 py-6">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6">
          {county.signals.map((signal) => (
            <div key={signal.name} className="text-center">
              <AnimatedCount target={signal.count} color={signal.color} />
              <p className="text-xs sm:text-sm text-slate-500 uppercase tracking-wide mt-1 sm:mt-2 leading-tight whitespace-pre-line">{signal.name}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

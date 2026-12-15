import React from "react";
import type { ExportUsage, ExportUsageTone } from "@/lib/csv-export-usage";

const TONE_COLORS: Record<ExportUsageTone, { used: string; saved: string }> = {
  ok: { used: "#2f8f58", saved: "#9fd2b2" },
  low: { used: "#c98a1b", saved: "#f0d08f" },
  out: { used: "#c2410c", saved: "#f5b59a" },
  uncapped: { used: "#94a3b8", saved: "#cbd5e1" },
};

const TRACK = "#e6e0d5";

function Arc({ radius, stroke, color, start, length }: { radius: number; stroke: number; color: string; start: number; length: number }) {
  if (length <= 0) return null;

  const circumference = 2 * Math.PI * radius;

  return (
    <circle
      r={radius}
      cx="50%"
      cy="50%"
      fill="none"
      stroke={color}
      strokeWidth={stroke}
      strokeDasharray={`${length * circumference} ${circumference}`}
      strokeDashoffset={-start * circumference}
    />
  );
}

/**
 * Small circle of this month's CSV export cap, shown next to the export
 * button. Solid arc = exported; light arc = the saved leads the next export sends.
 */
export function ExportUsageRing({ usage, size = 16 }: { usage: ExportUsage; size?: number }) {
  const stroke = Math.max(size / 7, 2.5);
  const radius = (size - stroke) / 2;
  const colors = TONE_COLORS[usage.tone];

  return (
    <svg aria-hidden="true" width={size} height={size} className="shrink-0 -rotate-90">
      <circle r={radius} cx="50%" cy="50%" fill="none" stroke={TRACK} strokeWidth={stroke} />
      <Arc radius={radius} stroke={stroke} color={colors.used} start={0} length={usage.usedFraction} />
      <Arc radius={radius} stroke={stroke} color={colors.saved} start={usage.usedFraction} length={usage.savedFraction} />
    </svg>
  );
}

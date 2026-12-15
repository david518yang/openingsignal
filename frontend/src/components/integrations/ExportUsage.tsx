import React from "react";
import type { ExportUsage, ExportUsageTone } from "@/lib/csv-export-usage";

const TONE_COLORS: Record<ExportUsageTone, { used: string; saved: string; text: string }> = {
  ok: { used: "#2f8f58", saved: "#9fd2b2", text: "text-[#2f8f58]" },
  low: { used: "#c98a1b", saved: "#f0d08f", text: "text-[#a86f0f]" },
  out: { used: "#c2410c", saved: "#f5b59a", text: "text-[#c2410c]" },
  uncapped: { used: "#94a3b8", saved: "#cbd5e1", text: "text-gray-600" },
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
      strokeLinecap="butt"
      strokeDasharray={`${length * circumference} ${circumference}`}
      strokeDashoffset={-start * circumference}
    />
  );
}

/**
 * Circle of this month's CSV export cap: solid arc = exported, light arc =
 * the saved leads the next export sends. `size` under 40 drops the centre text.
 */
export function ExportUsageRing({ usage, size = 18 }: { usage: ExportUsage; size?: number }) {
  const stroke = Math.max(size / 9, 2.5);
  const radius = (size - stroke) / 2;
  const colors = TONE_COLORS[usage.tone];
  const showText = size >= 40;
  const uncapped = usage.tone === "uncapped";

  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg aria-hidden="true" width={size} height={size} className="-rotate-90">
        <circle r={radius} cx="50%" cy="50%" fill="none" stroke={uncapped ? colors.saved : TRACK} strokeWidth={stroke} />
        <Arc radius={radius} stroke={stroke} color={colors.used} start={0} length={usage.usedFraction} />
        <Arc radius={radius} stroke={stroke} color={colors.saved} start={usage.usedFraction} length={usage.savedFraction} />
      </svg>
      {showText ? (
        <span className="absolute inset-0 flex flex-col items-center justify-center leading-none">
          <span className={`text-[0.95rem] font-semibold tabular-nums ${colors.text}`}>
            {uncapped ? "∞" : (usage.remaining ?? 0).toLocaleString()}
          </span>
          {uncapped ? null : <span className="mt-0.5 text-[0.6rem] uppercase tracking-wide text-gray-500">left</span>}
        </span>
      ) : null}
    </span>
  );
}

function LegendDot({ color, label, value }: { color: string; label: string; value: number }) {
  return (
    <span className="inline-flex items-center gap-1">
      <span aria-hidden="true" className="h-2 w-2 rounded-[2px]" style={{ backgroundColor: color }} />
      <span className="text-gray-500">{label}</span>
      <span className="font-medium tabular-nums text-gray-800">{value.toLocaleString()}</span>
    </span>
  );
}

/** Card with the ring, a stacked bar (exported | saved | left), and what happens next. */
export function ExportUsageMeter({ usage }: { usage: ExportUsage }) {
  const colors = TONE_COLORS[usage.tone];
  const resets = usage.resetsOn ? `Resets ${usage.resetsOn}.` : "Resets on the 1st.";

  if (usage.limit === null) {
    return (
      <div className="flex w-72 items-center gap-3 p-1">
        <ExportUsageRing usage={usage} size={64} />
        <div className="min-w-0 text-xs">
          <p className="text-sm font-semibold text-gray-900">No monthly cap</p>
          <p className="mt-0.5 text-gray-500">
            {usage.used.toLocaleString()} exported this month · {usage.saved.toLocaleString()} saved
          </p>
        </div>
      </div>
    );
  }

  const leftAfter = Math.max((usage.remaining ?? 0) - usage.saved, 0);

  return (
    <div className="w-72 p-1 text-xs">
      <div className="flex items-center gap-3">
        <ExportUsageRing usage={usage} size={64} />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-gray-900">
            {usage.used.toLocaleString()} of {usage.limit.toLocaleString()} exported
          </p>
          <p className="mt-0.5 text-gray-500">This month&apos;s CSV export cap. {resets}</p>
        </div>
      </div>

      <div aria-hidden="true" className="mt-3 flex h-2 overflow-hidden rounded-full" style={{ backgroundColor: TRACK }}>
        <span style={{ width: `${usage.usedFraction * 100}%`, backgroundColor: colors.used }} />
        <span style={{ width: `${usage.savedFraction * 100}%`, backgroundColor: colors.saved }} />
      </div>

      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
        <LegendDot color={colors.used} label="Exported" value={usage.used} />
        <LegendDot color={colors.saved} label="Saved" value={usage.saved} />
        <LegendDot color={TRACK} label="Left after" value={leftAfter} />
      </div>

      {usage.overBy > 0 ? (
        <p className={`mt-2 font-medium ${colors.text}`}>
          {usage.tone === "out"
            ? `No exports left this month. ${resets}`
            : `Up to ${usage.overBy.toLocaleString()} saved ${usage.overBy === 1 ? "lead does" : "leads do"} not fit. Unsave some first.`}
        </p>
      ) : null}
      <p className="mt-2 text-[0.7rem] text-gray-400">Leads you already exported this month do not count again.</p>
    </div>
  );
}

import type { Restaurant, RestaurantPin } from "@/lib/api";
import {
  resolveCustomerMapStatusToken,
  type RestaurantOpeningPillStatus,
} from "@/lib/opening-estimate";

export type LeadStatusTone =
  | "detected"
  | "pre_open"
  | "newly_operational"
  | "established"
  | "hold"
  | "dead"
  | "not_restaurant"
  | "neutral";

export const LEAD_STATUS_MAP_COLORS: Record<LeadStatusTone, string> = {
  detected: "#d9a441",
  pre_open: "#3d9470",
  newly_operational: "#3f7fbf",
  established: "#5b6aa0",
  hold: "#c48a2a",
  dead: "#b45353",
  not_restaurant: "#7c8794",
  neutral: "#7c8794",
};

export const LEAD_STATUS_LABELS: Record<LeadStatusTone, string> = {
  detected: "Detected",
  pre_open: "Pre Open",
  newly_operational: "Newly Operational",
  established: "Established",
  hold: "Hold",
  dead: "Dead",
  not_restaurant: "Not a Restaurant",
  neutral: "Status Pending",
};

function normalizeStatusLabel(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[_\s-]+/g, " ")
    .replace(/\s+/g, " ");
}

const LIFECYCLE_STATUS_LABELS = new Set([
  ...Object.values(LEAD_STATUS_LABELS).map(normalizeStatusLabel),
  "operational",
  "opening soon",
  "imminent",
  "emerging",
  "unknown",
  "unsure",
  "closed",
  "permanently closed",
  "confirmed open",
  "now open",
  "open",
]);

/**
 * True when a chip/badge label is a door-lifecycle or triage status.
 * List/map cards keep one authoritative status pill; a second "Pre Open"
 * next to "Newly Operational" is a conflict, not a second fact.
 */
export function isLifecycleStatusLabel(value: string | null | undefined): boolean {
  if (!value) return false;

  return LIFECYCLE_STATUS_LABELS.has(normalizeStatusLabel(value));
}

export const LEAD_STATUS_CARD_ACCENTS: Record<
  LeadStatusTone,
  {
    selectedBorder: string;
    selectedRing: string;
    selectedBg: string;
    hoverBorder: string;
    marker: string;
    pill: string;
  }
> = {
  detected: {
    selectedBorder: "border-amber-400",
    selectedRing: "ring-amber-100",
    selectedBg: "bg-amber-50/25",
    hoverBorder: "hover:border-amber-200",
    marker: "bg-amber-400",
    pill: "bg-amber-50 text-amber-700 border border-amber-200",
  },
  pre_open: {
    selectedBorder: "border-emerald-500",
    selectedRing: "ring-emerald-100",
    selectedBg: "bg-emerald-50/25",
    hoverBorder: "hover:border-emerald-200",
    marker: "bg-emerald-500",
    pill: "bg-emerald-50 text-emerald-700 border border-emerald-200",
  },
  newly_operational: {
    selectedBorder: "border-sky-500",
    selectedRing: "ring-sky-100",
    selectedBg: "bg-sky-50/25",
    hoverBorder: "hover:border-sky-200",
    marker: "bg-sky-500",
    pill: "bg-sky-50 text-sky-700 border border-sky-200",
  },
  established: {
    selectedBorder: "border-indigo-500",
    selectedRing: "ring-indigo-100",
    selectedBg: "bg-indigo-50/25",
    hoverBorder: "hover:border-indigo-200",
    marker: "bg-indigo-500",
    pill: "bg-indigo-50 text-indigo-700 border border-indigo-200",
  },
  hold: {
    selectedBorder: "border-amber-500",
    selectedRing: "ring-amber-100",
    selectedBg: "bg-amber-50/25",
    hoverBorder: "hover:border-amber-200",
    marker: "bg-amber-500",
    pill: "bg-amber-50 text-amber-800 border border-amber-200",
  },
  dead: {
    selectedBorder: "border-rose-500",
    selectedRing: "ring-rose-100",
    selectedBg: "bg-rose-50/25",
    hoverBorder: "hover:border-rose-200",
    marker: "bg-rose-500",
    pill: "bg-rose-50 text-rose-700 border border-rose-200",
  },
  not_restaurant: {
    selectedBorder: "border-slate-400",
    selectedRing: "ring-slate-100",
    selectedBg: "bg-slate-50/30",
    hoverBorder: "hover:border-slate-300",
    marker: "bg-slate-400",
    pill: "bg-slate-50 text-slate-600 border border-slate-200",
  },
  neutral: {
    selectedBorder: "border-slate-400",
    selectedRing: "ring-slate-100",
    selectedBg: "bg-slate-50/30",
    hoverBorder: "hover:border-slate-300",
    marker: "bg-slate-400",
    pill: "bg-slate-50 text-slate-700 border border-slate-200",
  },
};

export function getLeadStatusTone(
  lead:
    | Pick<Restaurant, "opening_estimate_json">
    | Pick<RestaurantPin, "opening_estimate_json">
    | Record<string, unknown>,
  pillStatus?: RestaurantOpeningPillStatus
): LeadStatusTone {
  // Lifecycle tokens on opening_estimate_json.lead_status still win.
  // Pipeline tokens (`active`, `pre_open_signal`) paint operational_status —
  // backend canonical_lead_status rewrites door-lifecycle values to `active`.
  // Triage (hold / dead / not_restaurant) stays its own pill.
  // Never lead_analysis_json.lead_status. Never operational_status unless
  // the estimate token is a pipeline/legacy value.
  const status = resolveCustomerMapStatusToken(lead);

  if (status === "hold" || pillStatus === "hold") {
    return "hold";
  }

  if (status === "dead" || pillStatus === "dead") {
    return "dead";
  }

  if (status === "not-restaurant" || pillStatus === "not_restaurant") {
    return "not_restaurant";
  }

  if (status === "established" || pillStatus === "established") {
    return "established";
  }

  if (
    status === "newly-operational" ||
    status === "operational" ||
    pillStatus === "operational" ||
    pillStatus === "confirmed_open"
  ) {
    return "newly_operational";
  }

  if (
    status === "pre-open" ||
    status === "opening-soon" ||
    status === "imminent" ||
    pillStatus === "pre_open" ||
    pillStatus === "opening_soon"
  ) {
    return "pre_open";
  }

  if (
    status === "detected" ||
    status === "emerging" ||
    status === "unknown" ||
    status === "unsure" ||
    pillStatus === "emerging" ||
    pillStatus === "unsure"
  ) {
    return "detected";
  }

  return "neutral";
}

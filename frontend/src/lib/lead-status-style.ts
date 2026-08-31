import type { Restaurant, RestaurantPin } from "@/lib/api";
import type { RestaurantOpeningPillStatus } from "@/lib/opening-estimate";

export type LeadStatusTone =
  | "detected"
  | "pre_open"
  | "newly_operational"
  | "neutral";

export const LEAD_STATUS_MAP_COLORS: Record<LeadStatusTone, string> = {
  detected: "#d9a441",
  pre_open: "#3d9470",
  newly_operational: "#3f7fbf",
  neutral: "#7c8794",
};

export const LEAD_STATUS_LABELS: Record<LeadStatusTone, string> = {
  detected: "Detected",
  pre_open: "Pre Open",
  newly_operational: "Newly Operational",
  neutral: "Status Pending",
};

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
  neutral: {
    selectedBorder: "border-slate-400",
    selectedRing: "ring-slate-100",
    selectedBg: "bg-slate-50/30",
    hoverBorder: "hover:border-slate-300",
    marker: "bg-slate-400",
    pill: "bg-slate-50 text-slate-700 border border-slate-200",
  },
};

function normalizeStatus(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/_/g, "-");
}

export function getLeadStatusTone(
  lead:
    | Pick<Restaurant, "opening_estimate_json">
    | Pick<RestaurantPin, "opening_estimate_json">
    | Record<string, unknown>,
  pillStatus?: RestaurantOpeningPillStatus
): LeadStatusTone {
  // Customer badges match opening_estimate_json.lead_status only.
  // Never the generated restaurants.lead_status / operational_status column,
  // and never lead_analysis_json.lead_status.
  const estimate =
    lead && typeof lead === "object" && "opening_estimate_json" in lead
      ? (lead as { opening_estimate_json?: { lead_status?: unknown } | null })
          .opening_estimate_json
      : null;
  const status = normalizeStatus(estimate?.lead_status);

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

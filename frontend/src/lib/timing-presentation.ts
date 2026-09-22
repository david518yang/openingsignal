import type { Restaurant } from "@/lib/api";
import { deriveLegacyOpeningEstimate } from "@/lib/opening-estimate";
import { asRecord, toCleanString } from "@/lib/lead-summary";

/** A model window is not an announced opening or a completed event. */
export function timingPresentation(restaurant: Restaurant, now = new Date()) {
  const estimate = asRecord(restaurant.opening_estimate_json);
  const derived = deriveLegacyOpeningEstimate(restaurant, estimate);
  const status = String(restaurant.operational_status || "").toLowerCase().replace(/-/g, "_");
  const operating = ["newly_operational", "established", "operational", "open"].includes(status)
    || estimate.already_open === true;
  const start = derived.estimated_opening_start;
  const end = derived.estimated_opening_end;
  const future = (start || end || "") > now.toISOString().slice(0, 10);
  const conflictingFuture = operating && future;
  const token = (toCleanString(estimate.primary_basis) || "").toLowerCase().replace(/-/g, "_");
  const evidence = asRecord(restaurant.evidence);
  let basis: string | null = null;
  if (token === "permit_based") basis = "Permit / plan-review estimate";
  else if (["routine_inspection", "inspection_based"].includes(token)) {
    // A stored model token alone cannot establish that an inspection exists.
    const inspection = asRecord(evidence.health_inspection);
    basis = Object.keys(inspection).length > 0 && inspection.found !== false
      ? "Inspection-based estimate" : "Basis not verified";
  } else if (token === "license_based") basis = "Licence-based estimate";
  else if (["web_research", "press_coverage", "mixed_signals"].includes(token)) basis = "Model estimate";
  else if (token && !["unknown", "none", "n_a", "insufficient_data"].includes(token)) basis = "Basis not verified";
  return {
    start: conflictingFuture ? null : start,
    end: conflictingFuture ? null : end,
    label: ["permit_based", "license_based", "routine_inspection", "inspection_based", "mixed_signals", "web_research", "review_based"].includes(token)
      || /^(permit|license|inspection|review|weak_signals|mixed_signals)/.test(derived.opening_estimate_method || "")
      ? "Model estimate" : "Opening estimate",
    basis,
    conflictingFuture,
  };
}

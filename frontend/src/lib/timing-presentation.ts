import type { Restaurant } from "@/lib/api";
import { deriveLegacyOpeningEstimate } from "@/lib/opening-estimate";
import { asRecord, toCleanString } from "@/lib/lead-summary";

function publicSourceUrl(estimate: Record<string, unknown>): string | null {
  for (const field of ["source_url", "opening_date_source_url", "opening_date_source"]) {
    try {
      const value = toCleanString(estimate[field]);
      if (!value) continue;
      const url = new URL(value);
      if (["https:", "http:"].includes(url.protocol)) return url.href;
    } catch { /* A source label is not a link. */ }
  }
  return null;
}

/** Keep explicit source reports distinct from model windows and unknown timing. */
export function timingPresentation(restaurant: Restaurant, now = new Date()) {
  const estimate = asRecord(restaurant.opening_estimate_json);
  const derived = deriveLegacyOpeningEstimate(restaurant, estimate);
  const token = (toCleanString(estimate.primary_basis) || "").toLowerCase().replace(/-/g, "_");
  const sourceUrl = publicSourceUrl(estimate);
  const announced = Boolean(sourceUrl && ["web_announcement", "grand_opening_announcement"].includes(token));
  const sourceReported = Boolean(sourceUrl && token === "direct_source");
  const start = derived.estimated_opening_start;
  const end = derived.estimated_opening_end;
  const hasEstimatedDate = Boolean(start || end);
  // review_based is ambiguous: legacy normalization also uses it for announcements.
  const modelBases = ["permit_based", "license_based", "routine_inspection", "inspection_based", "mixed_signals"];
  const modelMethods = ["permit_based", "license_based", "inspection_based", "weak_signals", "mixed_signals"];
  const model = hasEstimatedDate && (
    modelBases.includes(token) || (!token && modelMethods.includes(derived.opening_estimate_method || ""))
  );
  const status = String(restaurant.operational_status || "").toLowerCase().replace(/-/g, "_");
  const operating = ["newly_operational", "established", "operational", "open"].includes(status)
    || estimate.already_open === true;
  const today = now.toISOString().slice(0, 10);
  const future = [start, end].some(date => date !== null && date > today);
  const conflictingFuture = model && operating && future;
  const evidence = asRecord(restaurant.evidence);
  let basis: string | null = null;
  if (token === "permit_based") basis = "Permit / plan-review estimate";
  else if (["routine_inspection", "inspection_based"].includes(token)) {
    const inspection = asRecord(evidence.health_inspection);
    basis = Object.keys(inspection).length > 0 && inspection.found !== false
      ? "Inspection-based estimate" : "Basis not verified";
  } else if (token === "license_based") basis = "Licence-based estimate";
  else if (model) basis = "Model estimate";
  else if (announced) basis = "Source-linked announcement";
  else if (sourceReported) basis = "Source-reported timing";
  else if (token && !["unknown", "none", "n_a", "insufficient_data"].includes(token)) basis = "Basis not verified";
  return {
    start: conflictingFuture ? null : start,
    end: conflictingFuture ? null : end,
    label: announced ? (token === "grand_opening_announcement" ? "Announced grand opening" : "Announced opening")
      : sourceReported ? "Source-reported timing" : model ? "Model estimate" : "Opening timing · unverified",
    detail: announced ? "Date reported in the linked announcement"
      : sourceReported ? "Timing reported in the linked source"
      : model ? "Estimated from available records; not an announced opening date"
      : "Timing origin has not been verified",
    sourceUrl: announced || sourceReported ? sourceUrl : null,
    basis,
    conflictingFuture,
  };
}

import type { Restaurant, RestaurantPin } from "@/lib/api";
import { deriveLegacyOpeningEstimate } from "@/lib/opening-estimate";
import { asRecord, toCleanString } from "@/lib/lead-summary";

const DATE_SOURCE_FIELDS = ["source_url", "opening_date_source_url", "opening_date_source"];

function publicSourceUrl(estimate: Record<string, unknown>, fields = DATE_SOURCE_FIELDS): string | null {
  for (const field of fields) {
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
  // The server read the stored quote and it names this window (stated-window.ts).
  const statedAs = announced || sourceReported ? null : estimate.opening_window_stated;
  const statedUrl = statedAs === "source" ? publicSourceUrl(estimate, ["opening_window_source_url"]) : null;
  const stated = statedUrl !== null;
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
  const conflictingFuture = (model || stated) && operating && future;
  // A coming-soon place that is past its stated time has no window we can stand behind.
  const current = !operating && (end ?? start ?? "") >= today;
  const showsStated = stated && current;
  const showsEstimate = model || (statedAs === "estimate" && current);
  const evidence = asRecord(restaurant.evidence);
  // 2026-10-04 audit: primary_basis has 70+ spellings from older writers
  // (review_based, web_research, press_announcement, operator_announcement…)
  // and "routine_inspection" is stamped on leads with no inspection at all
  // (781 leads, 210 in Texas where no inspection source exists). Those cases
  // showed a negative "Basis not verified" chip on about 1,800 visible leads.
  // A chip we cannot explain is better left off than worded as a doubt.
  let basis: string | null = null;

  if (showsStated) basis = "Source-reported timing";
  else if (token === "permit_based") basis = "Permit / plan-review estimate";
  else if (["routine_inspection", "inspection_based"].includes(token)) {
    const inspection = asRecord(evidence.health_inspection);
    basis = Object.keys(inspection).length > 0 && inspection.found !== false
      ? "Inspection-based estimate" : null;
  } else if (token === "license_based") basis = "Licence-based estimate";
  else if (announced) basis = "Source-linked announcement";
  else if (sourceReported) basis = "Source-reported timing";
  else if (statedAs !== "estimate"
    && (token.startsWith("press") || token.startsWith("operator") || token === "web_announcement")) {
    basis = "Reported in press or by the operator";
  }

  // FM-FE-242: an unverified window is not shown at all; the status badge stands alone.
  const verified = announced || sourceReported || showsStated || (showsEstimate && (!stated || operating));
  const hidden = conflictingFuture || !verified;

  return {
    start: hidden ? null : start,
    end: hidden ? null : end,
    label: announced ? (token === "grand_opening_announcement" ? "Announced grand opening" : "Announced opening")
      : sourceReported || showsStated ? "Source-reported timing" : showsEstimate ? "Estimated opening" : "Opening timing",
    detail: announced ? "Date reported in the linked announcement"
      : sourceReported || showsStated ? "Timing reported in the linked source"
      : showsEstimate ? "Estimated from available records; not an announced opening date"
      : "Timing origin has not been verified",
    sourceUrl: announced || sourceReported ? sourceUrl : showsStated ? statedUrl : null,
    basis,
    conflictingFuture,
  };
}

// Hoisted formatter: avoids constructing a locale DateTimeFormat per pin across 1,000+ pins.
const OPENING_DATE_FMT = new Intl.DateTimeFormat("en-US", {
  month: "short",
  year: "numeric",
});

export function formatPinOpeningDate(r: Restaurant | RestaurantPin): string {
  // Same rule as the detail panel: no window unless its timing is verified.
  // SAFETY: a pin carries every field that timingPresentation reads.
  const timing = timingPresentation(r as Restaurant);

  const date = timing.start || timing.end;

  if (!date) return "";

  try {
    const parsed = new Date(date);

    if (!Number.isFinite(parsed.getTime())) return "";

    return OPENING_DATE_FMT.format(parsed);
  } catch {
    return "";
  }
}

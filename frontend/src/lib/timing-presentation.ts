import type { Restaurant, RestaurantPin } from "@/lib/api";
import { deriveLegacyOpeningEstimate } from "@/lib/opening-estimate";
import { openingWindowLabel, openingWindowStartLabel } from "@/lib/opening-window-label";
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

/**
 * The only stored day kinds that prove trade. An inspection, certificate,
 * permit, registration, guess or missing kind never does, so it shows no day.
 * A stated day also needs the server's yes (stated-open-day.ts).
 */
const OPEN_DAY_KINDS: Readonly<Record<string, {
  label: string;
  detail: string;
  format: Intl.DateTimeFormatOptions;
}>> = {
  stated_opening: {
    label: "Opened",
    detail: "Opening day stated by a source",
    format: { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" },
  },
  first_review: {
    label: "Open by",
    detail: "From an early customer review; the exact opening day is not known",
    format: { month: "short", year: "numeric", timeZone: "UTC" },
  },
};

function openDayPresentation(estimate: Record<string, unknown>, today: string) {
  const kind = OPEN_DAY_KINDS[toCleanString(estimate.opening_date_kind) || ""];
  const date = toCleanString(estimate.opening_date) || "";

  if (estimate.opening_date_kind === "stated_opening" && estimate.opening_date_stated !== true) return null;

  if (!kind || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date > today) return null;

  const parsed = new Date(`${date}T00:00:00Z`);

  if (!Number.isFinite(parsed.getTime())) return null;

  return {
    day: date,
    label: kind.label,
    date: parsed.toLocaleDateString("en-US", kind.format),
    detail: kind.detail,
    sourceUrl: publicSourceUrl(estimate, ["opening_date_source_url", "opening_date_source"]),
  };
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
  // A coming-soon place that is past its target has no window we can stand behind, whoever named it.
  const ended = (end ?? start ?? "") < today;
  const current = !operating && !ended;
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

  // A pre-open lead keeps its window even if a stale flag calls it open.
  const open = operating && status !== "pre_open";

  // FM-FE-242: an unverified window is not shown at all; the status badge stands alone.
  // An open lead shows `openDay` or nothing. Only a linked event that is still to
  // come, such as a grand opening after a soft opening, keeps its window.
  // Any other lead loses its window when the window ends: a delay is not a target.
  const verified = announced || sourceReported || showsStated || (showsEstimate && (!stated || operating));
  const hidden = (open ? !future : ended) || conflictingFuture || !verified;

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
    // The basis explains a window, which an open lead or an ended window does not have.
    basis: hidden && (open || (hasEstimatedDate && ended)) ? null : basis,
    conflictingFuture,
    open,
    openDay: open ? openDayPresentation(estimate, today) : null,
  };
}

export function formatPinOpeningDate(r: Restaurant | RestaurantPin, now = new Date()): string {
  // Same rule as the detail panel: no window unless its timing is verified.
  // SAFETY: a pin carries every field that timingPresentation reads.
  const timing = timingPresentation(r as Restaurant, now);

  // A window in progress names its end too: its first month alone reads as a missed date.
  if (timing.start && timing.start.slice(0, 7) < now.toISOString().slice(0, 7)) {
    return openingWindowLabel(timing.start, timing.end) ?? "";
  }

  return openingWindowStartLabel(timing.start, timing.end);
}

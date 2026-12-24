import { baseSource, bucketForSource } from "@/components/detail-panel/evidenceSourceBuckets";
import type { collectBucketedTimelineEvents } from "@/components/detail-panel/evidenceTimeline";
import type { Restaurant } from "@/lib/api";

type LeadEvidence = Parameters<typeof collectBucketedTimelineEvents>[0];

const REGISTRATION_BUCKETS: ReadonlySet<string> = new Set(["business_license", "business_entity"]);

/** True when a business registration on this lead carries the day in a date field. */
function isRegistrationDay(evidence: LeadEvidence, day: string): boolean {
  const dateField = new RegExp(`"(?:\\w*_)?date":"${day}`);

  return Object.entries(evidence ?? {}).some(
    ([source, payload]) =>
      REGISTRATION_BUCKETS.has(bucketForSource(baseSource(source))) &&
      dateField.test(JSON.stringify(payload) ?? "")
  );
}

export interface StartDayLabel {
  label: string;
  detail: string;
}

/**
 * Names the day in `location_start_date`. The column holds registration days,
 * state inspection days and days from other sources, so the label may claim a
 * registration only when a registration record on the lead has that same day.
 */
export function startDayLabel(
  evidence: LeadEvidence,
  estimate: Restaurant["opening_estimate_json"],
  storedDay: string
): StartDayLabel {
  const day = storedDay.slice(0, 10);

  if (isRegistrationDay(evidence, day)) {
    return {
      label: "Registered Location Start",
      detail: "Business registration; not a confirmed opening",
    };
  }

  if (estimate?.primary_basis === "inspection-based" && estimate.opening_date?.slice(0, 10) === day) {
    return { label: "Health inspection", detail: "Not a confirmed opening" };
  }

  return { label: "Start date on file", detail: "Not a confirmed opening" };
}

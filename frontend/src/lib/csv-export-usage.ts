import type { CsvExportQuota } from "@/lib/csv-export-quota";

/** Colour state of the export meter. */
export type ExportUsageTone = "ok" | "low" | "out" | "uncapped";

export type ExportUsage = {
  /** Leads exported this month. */
  used: number;
  /** Monthly cap; null means no cap. */
  limit: number | null;
  /** Leads left this month; null means no cap. */
  remaining: number | null;
  /** Saved leads on screen, the ones the next export sends. */
  saved: number;
  /** Share of the cap used, 0 to 1. 0 when there is no cap. */
  usedFraction: number;
  /** Share of the cap the saved leads would take, 0 to 1, after `usedFraction`. */
  savedFraction: number;
  /** Saved leads past what is left this month (upper bound: leads exported earlier this month are free again). */
  overBy: number;
  tone: ExportUsageTone;
  /** "Jan 1": the day the count resets, in UTC. Empty when the date does not parse. */
  resetsOn: string;
};

/** A cap with less than this share left shows as low. */
const LOW_SHARE = 0.2;

function clampFraction(value: number): number {
  return Math.min(Math.max(value, 0), 1);
}

function resetDay(resetsAt: string): string {
  const date = new Date(resetsAt);

  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

/** Everything the export ring and meter draw, from the quota and the saved count. */
export function exportUsage(quota: CsvExportQuota, savedCount: number): ExportUsage {
  const saved = Math.max(savedCount, 0);
  const resetsOn = resetDay(quota.resets_at);

  if (quota.limit === null) {
    return { used: quota.used, limit: null, remaining: null, saved, usedFraction: 0, savedFraction: 0, overBy: 0, tone: "uncapped", resetsOn };
  }

  const limit = quota.limit;
  const remaining = quota.remaining ?? Math.max(limit - quota.used, 0);
  const usedFraction = limit === 0 ? 1 : clampFraction(quota.used / limit);
  const savedFraction = limit === 0 ? 0 : clampFraction(Math.min(saved, remaining) / limit);
  const overBy = Math.max(saved - remaining, 0);

  let tone: ExportUsageTone = "ok";

  if (remaining === 0) tone = "out";
  else if (overBy > 0 || remaining < limit * LOW_SHARE) tone = "low";

  return { used: quota.used, limit, remaining, saved, usedFraction, savedFraction, overBy, tone, resetsOn };
}

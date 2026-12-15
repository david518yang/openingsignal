import { z } from "zod";

/** Backend `GET /api/exports/quota`. `limit: null` = no cap; `0` = the plan has no export. */
export const csvExportQuotaSchema = z.object({
  limit: z.number().int().nonnegative().nullable(),
  used: z.number().int().nonnegative(),
  remaining: z.number().int().nonnegative().nullable(),
  resets_at: z.string(),
});

export type CsvExportQuota = z.infer<typeof csvExportQuotaSchema>;

/** Error body of the backend export routes. */
const csvExportErrorSchema = z.object({
  error: z.string().optional(),
  code: z.string().optional(),
  remaining: z.number().optional(),
  limit: z.number().optional(),
  requested_new: z.number().optional(),
});

export function parseCsvExportQuota(body: string): CsvExportQuota | null {
  try {
    const parsed = csvExportQuotaSchema.safeParse(JSON.parse(body));

    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** The plan allows a CSV export at all. */
export function quotaAllowsExport(quota: CsvExportQuota | null): boolean {
  return quota !== null && quota.limit !== 0;
}

/** Button suffix, e.g. "88 left this month". Empty when there is no cap. */
export function quotaRemainingText(quota: CsvExportQuota | null): string {
  if (!quota || quota.remaining === null) return "";

  return `${quota.remaining.toLocaleString()} left this month`;
}

/** A message for a failed export, from the backend error body when it has one. */
export function csvExportErrorMessage(status: number, body: string): string {
  let parsed: z.infer<typeof csvExportErrorSchema> | null = null;

  try {
    const result = csvExportErrorSchema.safeParse(JSON.parse(body));

    parsed = result.success ? result.data : null;
  } catch {
    parsed = null;
  }

  if (parsed?.code === "export_quota_exceeded" && parsed.remaining !== undefined) {
    const left = parsed.remaining.toLocaleString();

    return `You have ${left} ${parsed.remaining === 1 ? "lead" : "leads"} left to export this month. Unsave some leads or wait for next month.`;
  }

  if (parsed?.code === "export_not_in_plan") return "Your plan does not include CSV export. Upgrade to Regional to export leads.";

  if (parsed?.code === "export_not_saved") return "Only saved leads can be exported. Save the leads first.";

  if (parsed?.error) return parsed.error;

  return status === 501 ? "CSV export is not available right now." : "Could not export CSV. Try again in a moment.";
}

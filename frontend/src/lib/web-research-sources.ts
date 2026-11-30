/** Accept the backend's reviewed links alongside older web research shapes. */
export function webResearchSourceRows(payload: Record<string, unknown>): Record<string, unknown>[] {
  const rows = [payload.sources, payload.signals, payload.results, payload.links, payload.items]
    .find((value) => Array.isArray(value) && value.length > 0);

  if (!Array.isArray(rows)) return [];

  return rows.flatMap((value) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) return [];
    const row = value as Record<string, unknown>;
    const relevance = row.relevance as Record<string, unknown> | undefined;

    if (row.revoked_at || row.rejected_as_irrelevant || relevance?.mentions_lead === false) return [];
    const kind = row.kind;

    const sourceType = row.source_type ?? row.sourceType ??
      (kind === "operator_site" || kind === "official" ? "Website" : kind === "press" ? "Press" : kind === "social" ? "Social" : undefined);

    return [{ ...row, source_type: sourceType }];
  });
}

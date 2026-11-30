import { resolveVerifiedLeadWebsites } from "@/lib/web-presence-resolved";

/** PostgREST's default maximum response size; keep list hydration complete. */
export const WEBSITE_EVIDENCE_PAGE_SIZE = 1000;

/**
 * Fetch all pages for one already-bounded lead/source query. The caller owns
 * the query shape, so this is one stream per source table rather than a query
 * per card or evidence row.
 */
export async function collectWebsiteEvidencePages<T>(
  fetchPage: (from: number, to: number) => Promise<T[]>,
  pageSize = WEBSITE_EVIDENCE_PAGE_SIZE,
): Promise<T[]> {
  const rows: T[] = [];

  for (let from = 0; ; from += pageSize) {
    const page = await fetchPage(from, from + pageSize - 1);
    rows.push(...page);

    if (page.length < pageSize) return rows;
  }
}

/** Add the compact list API fields without exposing any evidence payload. */
export function withVerifiedWebsiteUrls<T extends { id: string | number }>(
  rows: T[],
  evidenceByLead: Map<string, unknown>,
): Array<T & { verified_website_url: string | null; verified_website_urls: string[] }> {
  return rows.map((row) => {
    const verified_website_urls = resolveVerifiedLeadWebsites({
      evidence: evidenceByLead.get(String(row.id)),
    });

    return { ...row, verified_website_url: verified_website_urls[0] ?? null, verified_website_urls };
  });
}

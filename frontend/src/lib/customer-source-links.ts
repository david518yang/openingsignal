import filingEchoHosts from "./filing-echo-hosts.json";

/** The Comptroller's exact taxpayer + outlet query identifies one public record. */
function isExactTexasOutletRecord(value: string, url: URL): boolean {
  if (!/^https:\/\/data\.texas\.gov\/resource\/jrea-zgmq\.json\?/.test(value)
    || url.hash || url.pathname !== "/resource/jrea-zgmq.json") return false;
  const params = Array.from(url.searchParams);

  return params.length === 2
    && url.searchParams.getAll("taxpayer_number").length === 1
    && url.searchParams.getAll("outlet_number").length === 1
    && /^\d{11}$/.test(url.searchParams.get("taxpayer_number") ?? "")
    && /^\d+$/.test(url.searchParams.get("outlet_number") ?? "");
}

/**
 * Sites customers never get a link to: filing mirrors, registry scrapes and lead sellers.
 * The evidence itself may still show. Copy of the backend list
 * (scripts/utils/web_evidence_filter.py FILING_ECHO_HOSTS via docs/competitive/filing_echo_hosts.json).
 */
export const NO_LINK_HOSTS: readonly string[] = filingEchoHosts.hosts;

export function isNoLinkUrl(value: unknown): boolean {
  if (typeof value !== "string" || !value.trim()) return false;

  try {
    const raw = value.trim();
    const host = new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`).hostname.toLowerCase();

    return NO_LINK_HOSTS.some(blocked => host === blocked || host.endsWith(`.${blocked}`));
  } catch {
    return false;
  }
}

/** A URL safe to render as a link, or null for a no-link site. No other filtering. */
export function linkableUrl<T extends string | null | undefined>(value: T): T | null {
  return isNoLinkUrl(value) ? null : value;
}

/** Hide bulk JSON feeds; an exact official outlet record remains useful provenance. */
export function customerSourceUrl(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;

  if (isNoLinkUrl(value)) return null;

  try {
    const url = new URL(value.trim());

    if (!/^https?:$/.test(url.protocol) || url.username || url.password) return null;

    if (isExactTexasOutletRecord(value.trim(), url)) return url.href;

    // Bulk archives (CA ABC DailyExport-CSV.zip) download a file, not a record page.
    if (/\.(?:json|geojson|zip)$/i.test(url.pathname)) return null;

    if (/^\/api\/(?:views|resource)\//i.test(url.pathname) ||
      /^\/resource\/[a-z0-9]{4}-[a-z0-9]{4}(?:\b|\/)/i.test(url.pathname)) return null;

    if (["format", "$format", "output"].some((key) =>
      /^(?:json|geojson)$/i.test(url.searchParams.get(key) ?? "")
    )) return null;

    return url.href;
  } catch {
    return null;
  }
}

export type DisplaySource = { label: string; url: string | null };

/** Coalesce repeated citations while preserving each distinct source. */
export function uniqueDisplaySources(sources: DisplaySource[]): DisplaySource[] {
  const seen = new Map<string, DisplaySource>();

  for (const source of sources) {
    const url = customerSourceUrl(source.url);
    const label = source.label.trim();

    if (!url && !label) continue;
    const key = url ? `url:${url}` : `label:${label.toLowerCase()}`;

    if (!seen.has(key)) seen.set(key, { label: label || new URL(url!).hostname, url });
  }

  return Array.from(seen.values());
}

export type PersonDisplaySource = DisplaySource & { fields: string[] };

/** One citation per source on a person card, with the fields it supports. */
export function personDisplaySources(
  nameSources: DisplaySource[],
  contacts: Array<{ kind: "phone" | "email"; sources: DisplaySource[] }>,
  roleSources: Array<{ field: string; sources: DisplaySource[] }> = [],
): PersonDisplaySource[] {
  const grouped = new Map<string, PersonDisplaySource>();

  const add = (source: DisplaySource, field: string) => {
    const label = source.label.trim();
    const originalUrl = typeof source.url === "string" ? source.url.trim() : "";
    const url = customerSourceUrl(originalUrl);

    if (!url && !label) return;
    const key = originalUrl ? `url:${originalUrl}` : `label:${label.toLowerCase()}`;
    const current = grouped.get(key);

    if (current) {
      if (!current.fields.includes(field)) current.fields.push(field);
    } else {
      grouped.set(key, { label: label || new URL(url!).hostname, url, fields: [field] });
    }
  };

  nameSources.forEach((source) => add(source, "Name"));
  contacts.forEach((contact) => contact.sources.forEach((source) =>
    add(source, contact.kind === "phone" ? "Phone" : "Email")
  ));
  roleSources.forEach((claim) => claim.sources.forEach((source) => add(source, claim.field)));

  return Array.from(grouped.values());
}

/** A data feed is useful provenance, but opening its JSON is not a useful
 * customer-facing record. Keep its extracted facts on the card instead. */
export function customerSourceUrl(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  try {
    const url = new URL(value.trim());
    if (!/^https?:$/.test(url.protocol) || url.username || url.password) return null;
    if (/\.(?:json|geojson)$/i.test(url.pathname)) return null;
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

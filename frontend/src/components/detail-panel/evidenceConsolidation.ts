import { instagramPostUrl } from "@/lib/instagram-evidence";

/** Compare destinations without erasing record IDs or case-sensitive post IDs. */
export function evidenceUrlKey(value: string | null | undefined): string | null {
  if (!value?.trim()) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    if (!/^https?:$/.test(url.protocol)) return null;
    const post = instagramPostUrl(url.href);
    if (post) return post.replace(/^https:\/\/www\./, "").replace(/\/$/, "");
    url.hostname = url.hostname.toLowerCase().replace(/^www\./, "");
    if (url.hostname === "instagram.com") url.pathname = url.pathname.toLowerCase();
    for (const key of Array.from(url.searchParams.keys())) {
      if (/^(utm_.+|fbclid|gclid|igsh|igshid)$/i.test(key)) url.searchParams.delete(key);
    }
    url.searchParams.sort();
    return `${url.host}${url.pathname.replace(/\/+$/, "")}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}

/** Keep alternate extractions accessible under one source, rather than discarding facts. */
export function groupEvidenceSources<T extends { sourceUrl?: string | null; contentKey?: string }>(cards: T[]): T[][] {
  const groups: T[][] = [];
  const byUrl = new Map<string, T[]>();
  for (const card of cards) {
    const key = evidenceUrlKey(card.sourceUrl);
    const existing = key ? byUrl.get(key) : undefined;
    if (existing) {
      if (!card.contentKey || !existing.some((item) => item.contentKey === card.contentKey)) existing.push(card);
    }
    else {
      const group = [card];
      groups.push(group);
      if (key) byUrl.set(key, group);
    }
  }
  return groups;
}

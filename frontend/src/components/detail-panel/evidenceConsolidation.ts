import { instagramHandle, instagramPostUrl, type InstagramEvidence } from "@/lib/instagram-evidence";
import { extractSocialHandle } from "@/lib/social-links";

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

    // Feed refreshes append this synthetic revision marker to the same page.
    // Preserve other fragments: official portals can route by record in them.
    if (/^#modified-\d{4}-\d{2}-\d{2}$/.test(url.hash)) url.hash = "";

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

/** The account an Instagram profile URL names. Post and non-Instagram URLs name none. */
export function instagramProfileKey(url: string | null | undefined): string | null {
  return instagramHandle(extractSocialHandle("instagram", url));
}

function instagramPostKey(url: string | null | undefined): string | null {
  return instagramPostUrl(url) ? evidenceUrlKey(url) : null;
}

/** Instagram accounts and posts the panel already shows, so later links skip repeats. */
export type ShownInstagram = { accounts: Set<string>; posts: Set<string> };

/** Every Instagram card names its account, with or without posts, and shows its posts. */
export function shownInstagram(cards: InstagramEvidence[]): ShownInstagram {
  const accounts = new Set(cards.map((card) => instagramHandle(card.handle)).filter((key): key is string => Boolean(key)));
  const posts = new Set(cards.flatMap((card) => card.posts.map((post) => instagramPostKey(post.url))).filter((key): key is string => Boolean(key)));

  return { accounts, posts };
}

/** The Instagram account or post a link names. Links saved without a scheme count. */
function instagramLinkKeys(url: string | null | undefined): { account: string | null; post: string | null } {
  const value = url?.trim();
  const href = value && !/^https?:\/\//i.test(value) ? `https://${value.replace(/^\/+/, "")}` : value;
  const account = instagramProfileKey(href);

  return { account, post: account ? null : instagramPostKey(href) };
}

/** True when the page already shows this link's Instagram account or post. */
export function instagramLinkShown(url: string | null | undefined, shown: ShownInstagram): boolean {
  const { account, post } = instagramLinkKeys(url);

  return Boolean((account && shown.accounts.has(account)) || (post && shown.posts.has(post)));
}

/** Mark a link's Instagram account or post as shown. False when it already was. */
export function claimInstagramLink(url: string | null | undefined, shown: ShownInstagram): boolean {
  const { account, post } = instagramLinkKeys(url);

  if ((account && shown.accounts.has(account)) || (post && shown.posts.has(post))) return false;

  if (account) shown.accounts.add(account);

  if (post) shown.posts.add(post);

  return true;
}

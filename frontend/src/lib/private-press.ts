/**
 * Private press sources: evidence lives in prod for analysis; the UI hides it.
 *
 * NewOpeningsNYC Substack is a first-class NY opening source. Customer
 * surfaces must not render a card, timeline event, top link, or analysis cite
 * that names it or links to it. Photos still ship via lead_photos as
 * `opening_signal_photo` with no Substack source_url.
 */

export const PRIVATE_PRESS_HOSTS = ["newopeningsnyc.substack.com"] as const;
export const PRIVATE_PRESS_FEED_KEYS = ["newopeningsnyc_substack"] as const;

const PRIVATE_PRESS_MENTION_RE =
  /@?newopeningsnyc(?:\.substack\.com)?|new\s+openings\s+nyc/i;

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;

  return value as Record<string, unknown>;
}

function asString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function hostOf(url: unknown): string {
  const text = asString(url);

  if (!text) return "";

  try {
    return new URL(text).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
}

export function isPrivatePressUrl(url: unknown): boolean {
  const host = hostOf(url);

  if (!host) return false;

  return PRIVATE_PRESS_HOSTS.some(
    (blocked) => host === blocked || host.endsWith(`.${blocked}`)
  );
}

export function isPrivatePressFeedKey(value: unknown): boolean {
  const key = asString(value).toLowerCase();

  if (!key) return false;

  return (
    PRIVATE_PRESS_FEED_KEYS.includes(key as (typeof PRIVATE_PRESS_FEED_KEYS)[number]) ||
    key.includes("newopeningsnyc")
  );
}

function payloadLooksPrivate(record: Record<string, unknown>): boolean {
  if (isPrivatePressFeedKey(record.feed_source) || isPrivatePressFeedKey(record.source)) {
    return true;
  }

  for (const key of ["article_url", "source_url", "url", "link", "post_url"] as const) {
    if (isPrivatePressUrl(record[key])) return true;
  }

  return false;
}

export function isPrivatePressPayload(payload: unknown): boolean {
  if (Array.isArray(payload)) {
    return payload.length > 0 && payload.every((item) => isPrivatePressPayload(item));
  }

  const record = asRecord(payload);

  if (!record) return false;

  if (payloadLooksPrivate(record)) return true;
  const articles = record.articles;

  if (Array.isArray(articles) && articles.length > 0) {
    return articles.every((item) => isPrivatePressPayload(item));
  }

  return false;
}

const NESTED_LIST_KEYS = [
  "articles",
  "results",
  "sources",
  "items",
  "entries",
  "posts",
] as const;

const NESTED_URL_LIST_KEYS = ["key_urls", "urls", "links"] as const;

const PRIVATE_URL_FIELD_KEYS = [
  "article_url",
  "source_url",
  "url",
  "link",
  "post_url",
] as const;

/**
 * Drop a private-press payload, or strip private-press articles/results from a
 * mixed bundle (e.g. web_research hits). Returns null when nothing
 * customer-visible remains.
 */
export function dropPrivatePressPayload(payload: unknown): unknown | null {
  if (payload == null) return null;

  if (typeof payload === "string") {
    return isPrivatePressUrl(payload) ? null : payload;
  }

  if (Array.isArray(payload)) {
    const kept = payload
      .map((item) => dropPrivatePressPayload(item))
      .filter((item) => item != null);

    return kept.length ? kept : null;
  }

  const record = asRecord(payload);

  if (!record) return payload;

  if (payloadLooksPrivate(record)) return null;

  let next: Record<string, unknown> = record;
  let changed = false;

  // Copy the record once, on the first change, then write into the copy.
  const setField = (key: string, value: unknown[] | undefined) => {
    if (!changed) {
      next = { ...record };
      changed = true;
    }

    next[key] = value;
  };

  for (const key of NESTED_LIST_KEYS) {
    const list = next[key];

    if (!Array.isArray(list) || list.length === 0) continue;

    const kept = list
      .map((item) => dropPrivatePressPayload(item))
      .filter((item) => item != null);

    if (kept.length !== list.length) {
      setField(key, kept);
    }
  }

  for (const key of NESTED_URL_LIST_KEYS) {
    const list = next[key];

    if (!Array.isArray(list) || list.length === 0) continue;
    const kept = list.filter((item) => !isPrivatePressUrl(item));

    if (kept.length !== list.length) {
      setField(key, kept);
    }
  }

  for (const key of PRIVATE_URL_FIELD_KEYS) {
    if (isPrivatePressUrl(next[key])) {
      setField(key, undefined);
    }
  }

  if (payloadLooksPrivate(next)) return null;

  return changed ? next : payload;
}

export function stripPrivatePressAttribution(text: string): string {
  const sentences = text.split(/(?<=[.!?])\s+/);
  const kept = sentences.filter((sentence) => !PRIVATE_PRESS_MENTION_RE.test(sentence));

  return kept.join(" ").replace(/\s{2,}/g, " ").trim();
}

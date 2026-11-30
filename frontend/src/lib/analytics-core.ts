/**
 * Destination-agnostic analytics helpers. Safe to import from tests and
 * server code — no Mixpanel, gtag, or window access here.
 */

export const GA4_MEASUREMENT_ID = "G-CY3FVLJFQ6";

export const ATTRIBUTION_KEYS = [
  "ref",
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
  "gclid",
  "gbraid",
  "wbraid",
] as const;

export type AttributionKey = (typeof ATTRIBUTION_KEYS)[number];

export type AttributionProps = Partial<Record<AttributionKey, string>> & {
  landing_page?: string;
  landing_url?: string;
};

export const PERSISTED_EVENT_NAMES = new Set([
  "Session Started",
  "Page Viewed",
  "Sort Changed",
  "Pricing Page Viewed",
  "Signup Form Viewed",
  "Pre Signup Survey Completed",
  "Pre Checkout Survey Completed",
  "Notification Preferences Completed",
  "View Map Clicked",
  "Checkout Started",
  "Checkout Redirected",
  "Newsletter App Link Opened",
  "Restaurant Deep Link Opened",
  "Google Ads Landing Opened",
  "Organic Search Landing Opened",
  "AI Assistant Landing Opened",
  "Lead Viewed",
  "Lead View Ended",
  "Outbound Link Clicked",
  "Lead Saved",
  "Lead Unsaved",
  "Pipeline Stage Changed",
  "Contact Lookup Completed",
  "Search Performed",
  "Filter Applied",
  "CTA Clicked",
  "Sign Up",
  "Checkout Session Created",
  "Checkout Confirmed",
]);

export type OutboundLinkKind =
  | "website"
  | "social"
  | "maps"
  | "phone"
  | "email"
  | "evidence";

const SOCIAL_HOSTS = [
  "instagram.com",
  "facebook.com",
  "fb.com",
  "tiktok.com",
  "x.com",
  "twitter.com",
  "linkedin.com",
  "youtube.com",
  "youtu.be",
];

function normalized(value: unknown) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

export function extractAttributionFromSearch(
  search: string | URLSearchParams
): AttributionProps {
  const params =
    typeof search === "string" ? new URLSearchParams(search) : search;

  const captured: AttributionProps = {};

  for (const key of ATTRIBUTION_KEYS) {
    const value = params.get(key);

    if (value) captured[key] = value;
  }

  return captured;
}

export function isPaidGoogleLanding(props: Record<string, unknown>) {
  const source = normalized(props.utm_source);
  const medium = normalized(props.utm_medium);

  return (
    Boolean(props.gclid || props.gbraid || props.wbraid) ||
    (source === "google" &&
      ["cpc", "paid", "paid_search", "ppc"].includes(medium))
  );
}

export function isNewsletterLanding(props: Record<string, unknown>) {
  return (
    normalized(props.utm_source) === "newsletter" ||
    (normalized(props.utm_medium) === "email" &&
      normalized(props.utm_source) !== "referral")
  );
}

export function isOrganicGoogleLanding(props: Record<string, unknown>) {
  if (isPaidGoogleLanding(props)) return false;

  if (
    normalized(props.utm_medium) === "organic" &&
    normalized(props.utm_source) === "google"
  ) {
    return true;
  }

  try {
    const host = new URL(String(props.referrer)).hostname;

    return /^(www\.)?google\.(com|[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2})$/.test(host) && !props.utm_source;
  } catch { return false; }
}

const AI_ASSISTANT_HOSTS: [RegExp, string][] = [
  [/(^|\.)chatgpt\.com$|(^|\.)openai\.com$/, "chatgpt"],
  [/(^|\.)perplexity\.ai$/, "perplexity"],
  [/(^|\.)gemini\.google\.com$|(^|\.)bard\.google\.com$/, "gemini"],
  [/(^|\.)copilot\.microsoft\.com$/, "copilot"],
  [/(^|\.)claude\.ai$/, "claude"],
  [/(^|\.)you\.com$/, "you"],
  [/(^|\.)meta\.ai$/, "meta_ai"],
  [/(^|\.)grok\.com$/, "grok"],
];

function aiAssistantFromHost(host: string): string | null {
  for (const [pattern, name] of AI_ASSISTANT_HOSTS) {
    if (pattern.test(host)) return name;
  }

  return null;
}

/** Name of the AI assistant that sent this visit (utm_source or referrer), or null. */
export function aiAssistantSource(props: Record<string, unknown>): string | null {
  const source = normalized(props.utm_source);

  if (source) {
    const fromUtm = aiAssistantFromHost(source.replace(/^https?:\/\//, "").split("/")[0]);

    if (fromUtm) return fromUtm;
  }

  try {
    return aiAssistantFromHost(new URL(String(props.referrer)).hostname.toLowerCase());
  } catch {
    return null;
  }
}

export function hasCampaignAttribution(props: Record<string, unknown>) {
  return Boolean(
    props.utm_source ||
      props.utm_medium ||
      props.utm_campaign ||
      props.gclid ||
      props.gbraid ||
      props.wbraid ||
      props.ref
  );
}

export function toGa4EventName(name: string) {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 40);
}

export function shouldPersistEvent(
  name: string,
  ..._unused: [Record<string, unknown>?]
) {
  void _unused;

  return PERSISTED_EVENT_NAMES.has(name);
}

export function classifyOutboundHref(
  href: string,
  pageOrigin?: string
): { kind: OutboundLinkKind; host: string; track: boolean } | null {
  const trimmed = href.trim();

  if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith("javascript:")) {
    return null;
  }

  if (trimmed.toLowerCase().startsWith("tel:")) {
    return { kind: "phone", host: "tel", track: true };
  }

  if (trimmed.toLowerCase().startsWith("mailto:")) {
    return { kind: "email", host: "mailto", track: true };
  }

  let url: URL;

  try {
    url = new URL(trimmed, pageOrigin || "https://www.openingsignal.com");
  } catch {
    return null;
  }

  if (pageOrigin && url.origin === pageOrigin) {
    return { kind: "website", host: url.hostname, track: false };
  }

  if (!["http:", "https:"].includes(url.protocol)) return null;

  const host = url.hostname.toLowerCase().replace(/^www\./, "");

  if (SOCIAL_HOSTS.some((social) => host === social || host.endsWith(`.${social}`))) {
    return { kind: "social", host, track: true };
  }

  if (
    (host === "google.com" && url.pathname.startsWith("/maps")) ||
    host === "maps.google.com" ||
    host === "goo.gl" ||
    ((host === "google.com" || host.endsWith(".google.com")) && url.pathname.includes("/maps"))
  ) {
    return { kind: "maps", host, track: true };
  }

  return { kind: "website", host, track: true };
}

export const ANALYTICS_VERSION = 2;
export const SESSION_TIMEOUT_MS = 30 * 60 * 1000;

export function sessionExpired(lastActivity: number, now: number) {
  return !Number.isFinite(lastActivity) || now < lastActivity || now - lastActivity >= SESSION_TIMEOUT_MS;
}

// Query strings can contain auth codes, checkout IDs and contact information.
export function safeAnalyticsUrl(value: string) {
  try {
    const url = new URL(value, "https://www.openingsignal.com");

    if (!["http:", "https:"].includes(url.protocol)) return "";

    return `${url.origin}${url.pathname}`;
  } catch { return ""; }
}

export function analyticsEnabled(hostname: string, environment?: string, override?: string) {
  if (override === "false") return false;

  if (override === "true") return true;

  return environment !== "preview" && environment !== "development" &&
    ["openingsignal.com", "www.openingsignal.com"].includes(hostname);
}

const PRIVATE_KEYS = /^(email|\$email|phone|phone_number|password|token|access_token|refresh_token|authorization|search_term|link_text|code)$/i;
const MAX_PROP_STRING = 500;
const MAX_PROP_KEYS = 40;

export function sanitizeEventProperties(
  props: Record<string, unknown> | undefined
): Record<string, unknown> {
  if (!props) return {};
  const next: Record<string, unknown> = {};
  const keys = Object.keys(props).slice(0, MAX_PROP_KEYS);

  for (const key of keys) {
    if (PRIVATE_KEYS.test(key)) continue;
    const value = props[key];

    if (value == null) continue;

    if (typeof value === "string") {
      next[key] = /url|referrer|^\$initial_referrer$/.test(key)
        ? safeAnalyticsUrl(value).slice(0, MAX_PROP_STRING)
        : value.slice(0, MAX_PROP_STRING);
      continue;
    }

    if (typeof value === "number" || typeof value === "boolean") {
      if (typeof value !== "number" || Number.isFinite(value)) next[key] = value;
      continue;
    }

    if (Array.isArray(value)) {
      next[key] = value.filter((item) => typeof item === "string" || typeof item === "boolean" || (typeof item === "number" && Number.isFinite(item))).slice(0, 20).map((item) =>
        typeof item === "string" ? item.slice(0, 120) : item
      );
      continue;
    }

    if (typeof value === "object") continue;
  }

  return next;
}

export function toGa4Params(props: Record<string, unknown>) {
  const sanitized = sanitizeEventProperties(props);
  const params: Record<string, unknown> = {};

  if (typeof sanitized.utm_source === "string") params.source = sanitized.utm_source;

  if (typeof sanitized.utm_medium === "string") params.medium = sanitized.utm_medium;

  if (typeof sanitized.utm_campaign === "string") params.campaign = sanitized.utm_campaign;

  if (typeof sanitized.utm_content === "string") params.content = sanitized.utm_content;

  if (typeof sanitized.utm_term === "string") params.term = sanitized.utm_term;

  for (const [key, value] of Object.entries(sanitized)) {
    if (key.startsWith("utm_")) continue;
    const gaKey = key.replace(/[^a-zA-Z0-9_]/g, "_").slice(0, 40);

    if (!gaKey) continue;

    if (typeof value === "string") {
      params[gaKey] = value.slice(0, 100);
    } else if (typeof value === "number" || typeof value === "boolean") {
      params[gaKey] = value;
    }
  }

  return params;
}

export function restaurantIdFromPageUrl(pageUrl: string | null | undefined) {
  if (!pageUrl) return null;

  try {
    const url = new URL(pageUrl, "https://www.openingsignal.com");

    return url.searchParams.get("id") || url.searchParams.get("restaurantId");
  } catch {
    return null;
  }
}

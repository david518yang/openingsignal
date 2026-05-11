"use client";

import mixpanel from "mixpanel-browser";

const MIXPANEL_TOKEN = process.env.NEXT_PUBLIC_MIXPANEL_TOKEN;
const UTM_PARAM_KEYS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
  "utm_id",
] as const;
const GOOGLE_ADS_CLICK_ID_PARAM_KEYS = [
  "gclid",
  "gbraid",
  "wbraid",
  "dclid",
] as const;
const GOOGLE_ADS_PARAM_KEYS = [
  ...GOOGLE_ADS_CLICK_ID_PARAM_KEYS,
  "gad_source",
] as const;
const URL_ATTRIBUTION_PARAM_KEYS = [
  ...UTM_PARAM_KEYS,
  ...GOOGLE_ADS_PARAM_KEYS,
] as const;
const FIRST_ATTRIBUTION_STORAGE_KEY = "os_first_attribution";
const LATEST_ATTRIBUTION_STORAGE_KEY = "os_latest_attribution";
const TRACK_EVENT_TIMEOUT_MS = 1200;

let isInitialized = false;

type UrlAttributionKey = (typeof URL_ATTRIBUTION_PARAM_KEYS)[number];
type DerivedAttributionKey =
  | "ref"
  | "referring_domain"
  | "traffic_source"
  | "traffic_medium"
  | "traffic_channel"
  | "search_engine"
  | "google_ads_click_id_type";
type AttributionParams = Partial<Record<UrlAttributionKey | DerivedAttributionKey, string>>;

export interface AttributionCapture {
  current: AttributionParams;
  first: AttributionParams;
  eventProps: Record<string, unknown>;
  hasCurrentAttribution: boolean;
}

export function initMixpanel() {
  if (isInitialized) return;

  if (!MIXPANEL_TOKEN) {
    console.warn("Mixpanel token not found — skipping init");
    return;
  }

  mixpanel.init(MIXPANEL_TOKEN, {
    autocapture: false,
    record_sessions_percent: 20,
    batch_requests: false,
  });
  isInitialized = true;
}

function readStoredAttribution(key: string): AttributionParams {
  try {
    const raw = readStorageValue(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return {};

    return Object.fromEntries(
      Object.entries(parsed).filter(
        ([, value]) => typeof value === "string" && value.trim().length > 0
      )
    ) as AttributionParams;
  } catch {
    return {};
  }
}

function readStorageValue(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStoredAttribution(key: string, value: AttributionParams) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

function cleanParamValue(value: string | null): string | undefined {
  const trimmed = value?.trim();
  return trimmed || undefined;
}

function referringDomainFromUrl(value: string) {
  try {
    return new URL(value).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return undefined;
  }
}

function searchEngineFromReferrer(referrer: string) {
  const domain = referringDomainFromUrl(referrer);
  if (!domain) return undefined;

  if (domain === "google.com" || domain.endsWith(".google.com")) return "google";
  if (domain === "bing.com" || domain.endsWith(".bing.com")) return "bing";
  if (domain === "yahoo.com" || domain.endsWith(".yahoo.com")) return "yahoo";
  if (domain === "duckduckgo.com" || domain.endsWith(".duckduckgo.com")) return "duckduckgo";
  if (domain === "perplexity.ai" || domain.endsWith(".perplexity.ai")) return "perplexity";

  return undefined;
}

function googleAdsClickIdType(params: AttributionParams) {
  return GOOGLE_ADS_CLICK_ID_PARAM_KEYS.find((key) => Boolean(params[key]));
}

function attributionEventProps(
  current: AttributionParams,
  first: AttributionParams
): Record<string, unknown> {
  const props: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(current)) {
    if (value) props[key] = value;
  }

  for (const [key, value] of Object.entries(first)) {
    if (value) props[`initial_${key}`] = value;
  }

  return props;
}

function prefixedAttributionProps(
  prefix: string,
  values: AttributionParams
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(values)
      .filter((entry): entry is [string, string] => Boolean(entry[1]))
      .map(([key, value]) => [`${prefix}_${key}`, value])
  );
}

/**
 * Captures UTM/ref attribution from the current URL, persists first/latest touch,
 * and registers attribution as Mixpanel super properties for later events.
 */
export function captureAttribution(): AttributionCapture | null {
  if (typeof window === "undefined") return null;

  const params = new URLSearchParams(window.location.search);
  const current: AttributionParams = {};

  for (const key of URL_ATTRIBUTION_PARAM_KEYS) {
    const value = cleanParamValue(params.get(key));
    if (value) current[key] = value;
  }

  const clickIdType = googleAdsClickIdType(current);
  const hasGoogleAdsParam = GOOGLE_ADS_PARAM_KEYS.some((key) => Boolean(current[key]));
  if (hasGoogleAdsParam) {
    if (clickIdType) {
      current.google_ads_click_id_type = clickIdType;
    }
    current.traffic_source = current.utm_source ?? "google";
    current.traffic_medium = current.utm_medium ?? "cpc";
    current.traffic_channel = "paid_search";
  }

  const ref = cleanParamValue(params.get("ref"));
  if (ref) {
    current.ref = ref;
    try {
      localStorage.setItem("os_ref", ref);
    } catch {}
    params.delete("ref");
    const newUrl = params.toString()
      ? `${window.location.pathname}?${params}`
      : window.location.pathname;
    window.history.replaceState({}, "", newUrl);
  }

  const hasExplicitAttribution = Object.keys(current).length > 0;
  const referrer = cleanParamValue(document.referrer);
  const referringDomain = referrer ? referringDomainFromUrl(referrer) : undefined;
  if (referringDomain) {
    current.referring_domain = referringDomain;
  }

  const searchEngine = referrer ? searchEngineFromReferrer(referrer) : undefined;
  if (searchEngine && !hasExplicitAttribution) {
    current.search_engine = searchEngine;
    current.traffic_source = searchEngine;
    current.traffic_medium = "organic";
    current.traffic_channel = "organic_search";
    if (referringDomain) current.referring_domain = referringDomain;
  }

  const storedRef = cleanParamValue(readStorageValue("os_ref"));
  const hasCurrentAttribution = Object.keys(current).length > 0;
  const latest = hasCurrentAttribution
    ? current
    : {
        ...readStoredAttribution(LATEST_ATTRIBUTION_STORAGE_KEY),
        ...(storedRef ? { ref: storedRef } : {}),
      };
  let first = readStoredAttribution(FIRST_ATTRIBUTION_STORAGE_KEY);

  if (hasCurrentAttribution) {
    writeStoredAttribution(LATEST_ATTRIBUTION_STORAGE_KEY, current);
    if (Object.keys(first).length === 0) {
      first = current;
      writeStoredAttribution(FIRST_ATTRIBUTION_STORAGE_KEY, first);
    }
  }

  if (Object.keys(first).length === 0 && storedRef) {
    first = { ref: storedRef };
  }

  const eventProps = attributionEventProps(latest, first);

  if (isInitialized && Object.keys(eventProps).length > 0) {
    mixpanel.register(eventProps);
  }

  return {
    current: latest,
    first,
    eventProps,
    hasCurrentAttribution,
  };
}

/**
 * Backward-compatible alias for older callers.
 */
export function captureSource() {
  captureAttribution();
}

/**
 * Thin wrapper that no-ops if Mixpanel isn't initialized.
 * Returns a Promise that resolves once the event is flushed to the network,
 * so callers can `await trackEvent(...)` before navigating away.
 */
export function trackEvent(
  name: string,
  props?: Record<string, unknown>
): Promise<void> {
  if (!isInitialized) return Promise.resolve();
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      resolve();
    };
    const timeout = setTimeout(finish, TRACK_EVENT_TIMEOUT_MS);

    mixpanel.track(name, props, { send_immediately: true }, finish);
  });
}

/**
 * Calls mixpanel.identify() + mixpanel.people.set() for user identification.
 */
export function identifyUser(
  userId: string,
  traits?: Record<string, unknown>
) {
  if (!isInitialized) return;
  mixpanel.identify(userId);
  mixpanel.register({ user_id: userId });
  const latestAttribution = readStoredAttribution(LATEST_ATTRIBUTION_STORAGE_KEY);
  const firstAttribution = readStoredAttribution(FIRST_ATTRIBUTION_STORAGE_KEY);
  const superProps = attributionEventProps(latestAttribution, firstAttribution);
  if (Object.keys(superProps).length > 0) {
    mixpanel.register(superProps);
  }
  if (traits) {
    mixpanel.people.set(traits);
  }
  const latestPeopleProps = prefixedAttributionProps("latest", latestAttribution);
  if (Object.keys(latestPeopleProps).length > 0) {
    mixpanel.people.set(latestPeopleProps);
  }
  const firstPeopleProps = prefixedAttributionProps("initial", firstAttribution);
  if (Object.keys(firstPeopleProps).length > 0) {
    mixpanel.people.set_once(firstPeopleProps);
  }
}

/**
 * Sets user properties only if they haven't been set before.
 * Useful for properties like signup_date that should never be overwritten.
 */
export function setOnceUserProps(props: Record<string, unknown>) {
  if (!isInitialized) return;
  mixpanel.people.set_once(props);
}

/**
 * Clears local Mixpanel identity/device state (use on sign out).
 */
export function resetMixpanelIdentity() {
  if (!isInitialized) return;
  mixpanel.reset();
}

export default mixpanel;

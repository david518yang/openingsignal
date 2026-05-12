"use client";

import mixpanel from "mixpanel-browser";

const MIXPANEL_TOKEN = process.env.NEXT_PUBLIC_MIXPANEL_TOKEN;

let isInitialized = false;

const ATTRIBUTION_STORAGE_KEY = "os_attribution";
const ATTRIBUTION_KEYS = [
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

export type AttributionProps = Partial<Record<(typeof ATTRIBUTION_KEYS)[number], string>> & {
  landing_page?: string;
  landing_url?: string;
};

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

function readStoredAttribution(): AttributionProps {
  if (typeof window === "undefined") return {};

  try {
    const stored = localStorage.getItem(ATTRIBUTION_STORAGE_KEY);
    return stored ? (JSON.parse(stored) as AttributionProps) : {};
  } catch {
    return {};
  }
}

function writeStoredAttribution(props: AttributionProps) {
  localStorage.setItem(ATTRIBUTION_STORAGE_KEY, JSON.stringify(props));
}

export function getAttributionProperties(): AttributionProps {
  const stored = readStoredAttribution();
  if (stored.ref) return stored;

  const legacyRef = typeof window !== "undefined" ? localStorage.getItem("os_ref") : null;
  return legacyRef ? { ...stored, ref: legacyRef } : stored;
}

/**
 * Captures one simple campaign/source payload on first load and registers it
 * as Mixpanel super properties so attribution follows signup and product events.
 */
export function captureSource(): AttributionProps {
  if (typeof window === "undefined") return {};

  const stored = readStoredAttribution();
  const params = new URLSearchParams(window.location.search);
  const captured: AttributionProps = {};

  for (const key of ATTRIBUTION_KEYS) {
    const value = params.get(key);
    if (value) captured[key] = value;
  }

  if (captured.ref) {
    localStorage.setItem("os_ref", captured.ref);
    params.delete("ref");
    const newUrl = params.toString()
      ? `${window.location.pathname}?${params}`
      : window.location.pathname;
    window.history.replaceState({}, "", newUrl);
  }

  const nextAttribution =
    Object.keys(captured).length > 0
      ? {
          ...stored,
          ...captured,
          landing_page: stored.landing_page ?? window.location.pathname,
          landing_url: stored.landing_url ?? window.location.href,
        }
      : getAttributionProperties();

  if (Object.keys(captured).length > 0) {
    writeStoredAttribution(nextAttribution);
  }

  if (Object.keys(nextAttribution).length > 0 && isInitialized) {
    mixpanel.register(nextAttribution);
  }

  return nextAttribution;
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
    mixpanel.track(name, props, { send_immediately: true }, () => resolve());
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
  if (traits) {
    mixpanel.people.set(traits);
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

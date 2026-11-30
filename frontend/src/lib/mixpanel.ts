"use client";

import mixpanel from "mixpanel-browser";
import { analyticsContext, fanOutAnalytics, trackingEnabled, randomId } from "@/lib/analytics";
import { markInternalDevice } from "@/lib/internal-users";
import {
  ATTRIBUTION_KEYS,
  extractAttributionFromSearch,
  safeAnalyticsUrl,
  sanitizeEventProperties,
  type AttributionProps,
} from "@/lib/analytics-core";

const MIXPANEL_TOKEN = process.env.NEXT_PUBLIC_MIXPANEL_TOKEN;

let isInitialized = false;

const ATTRIBUTION_STORAGE_KEY = "os_attribution";
let visitAttribution: AttributionProps = {};

export type { AttributionProps };

export function initMixpanel() {
  if (isInitialized || !trackingEnabled()) return;

  if (!MIXPANEL_TOKEN) {
    console.warn("Mixpanel token not found — skipping init");

    return;
  }

  mixpanel.init(MIXPANEL_TOKEN, {
    autocapture: false,
    track_pageview: false,
    record_sessions_percent: window.location.pathname.startsWith("/restaurantmap") ? 20 : 0,
    record_mask_all_text: true,
    record_mask_all_inputs: true,
    batch_requests: true,
    hooks: {
      before_send_events: (event) => ({ ...event, properties: {
        ...sanitizeEventProperties(event.properties),
        // These are SDK transport/identity fields, not application form data.
        token: event.properties.token,
        distinct_id: event.properties.distinct_id,
        $device_id: event.properties.$device_id,
        $user_id: event.properties.$user_id,
        $insert_id: event.properties.$insert_id,
      } }),
    },
  });
  isInitialized = true;
}

function readStoredAttribution(): AttributionProps {
  if (typeof window === "undefined") return {};

  try {
    const stored = localStorage.getItem(ATTRIBUTION_STORAGE_KEY);
    const parsed = stored ? JSON.parse(stored) : null;

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};

    return Object.fromEntries([...ATTRIBUTION_KEYS, "landing_page", "landing_url"]
      .flatMap((key) => typeof parsed[key] === "string"
        ? [[key, key === "landing_url" ? safeAnalyticsUrl(parsed[key]) : parsed[key].slice(0, 500)]]
        : []));
  } catch {
    return {};
  }
}

function writeStoredAttribution(props: AttributionProps) {
  try { localStorage.setItem(ATTRIBUTION_STORAGE_KEY, JSON.stringify(props)); } catch { /* optional */ }
}

export function getAttributionProperties(): AttributionProps {
  const stored = readStoredAttribution();

  if (stored.ref) return stored;

  let legacyRef: string | null = null;

  try { legacyRef = typeof window !== "undefined" ? localStorage.getItem("os_ref") : null; } catch { /* optional */ }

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
  visitAttribution = extractAttributionFromSearch(window.location.search);

  for (const key of ATTRIBUTION_KEYS) {
    const value = params.get(key);

    if (value) captured[key] = value;
  }

  if (captured.ref) {
    try { localStorage.setItem("os_ref", captured.ref); } catch { /* optional */ }

    params.delete("ref");

    const newUrl = params.toString()
      ? `${window.location.pathname}?${params}`
      : window.location.pathname;

    window.history.replaceState(window.history.state, "", newUrl + window.location.hash);
  }

  const nextAttribution =
    Object.keys(stored).length === 0 && Object.keys(captured).length > 0
      ? {
          ...captured,
          landing_page: stored.landing_page ?? window.location.pathname,
          landing_url: safeAnalyticsUrl(window.location.href),
        }
      : getAttributionProperties();

  if (Object.keys(captured).length > 0) {
    writeStoredAttribution(nextAttribution);
  }

  if (Object.keys(nextAttribution).length > 0 && isInitialized) {
    mixpanel.register(Object.fromEntries(Object.entries(sanitizeEventProperties(nextAttribution)).map(([key, value]) => [`first_touch_${key}`, value])));

    for (const key of ATTRIBUTION_KEYS) mixpanel.unregister(key);
  }

  return sanitizeEventProperties(nextAttribution) as AttributionProps;
}

/** All destinations share sanitized context and event/session IDs. Analytics never blocks navigation. */
export function trackEvent(name: string, props?: Record<string, unknown>): Promise<void> {
  if (!trackingEnabled()) return Promise.resolve();
  initMixpanel();

  if (isInitialized && mixpanel.has_opted_out_tracking()) return Promise.resolve();
  const firstTouch = Object.fromEntries(Object.entries(getAttributionProperties()).map(([key, value]) => [`first_touch_${key}`, value]));
  const context = analyticsContext({ ...firstTouch, ...visitAttribution, ...props });

  const send = (eventName: string, properties: Record<string, unknown>): Promise<void> => {
    fanOutAnalytics(eventName, properties);

    if (!isInitialized) return Promise.resolve();

    return new Promise((resolve) => {
      const timeout = setTimeout(resolve, 1500);
      const done = () => { clearTimeout(timeout); resolve(); };

      try { mixpanel.track(eventName, { ...properties, $insert_id: properties.event_id }, { send_immediately: true }, done); }
      catch { done(); }
    });
  };

  if (context.isNewSession) {
    void send("Session Started", { ...context.properties, event_id: randomId() });
  }

  // Session starts are emitted by the session tracker, including after an idle gap.
  return name === "Session Started" ? Promise.resolve() : send(name, context.properties);
}

/**
 * Calls mixpanel.identify() + mixpanel.people.set() for user identification.
 */
export function identifyUser(
  userId: string,
  traits?: Record<string, unknown>
) {
  initMixpanel();

  if (!isInitialized) return;
  const previous = mixpanel.get_property("user_id");

  if (previous && previous !== userId) mixpanel.reset();
  mixpanel.identify(userId);
  mixpanel.register({ user_id: userId,
    ...(traits?.tier ? { user_tier: traits.tier, is_admin: traits.tier === "admin" } : {}),
    ...(traits?.subscription_status ? { subscription_status: traits.subscription_status } : {}),
  });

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

  if (mixpanel.get_property("user_id") || mixpanel.get_property("$user_id")) mixpanel.reset();
}

/** Staff signed in: mark this browser (trackingEnabled() is false from now on) and stop any recording. */
export function stopInternalTracking() {
  markInternalDevice();

  if (!isInitialized) return;

  try { mixpanel.stop_session_recording(); } catch { /* recorder not running */ }
}

export default mixpanel;

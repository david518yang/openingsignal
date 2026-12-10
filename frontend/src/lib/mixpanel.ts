"use client";

import type { OverridedMixpanel } from "mixpanel-browser";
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

let mixpanelInstance: OverridedMixpanel | null = null;
let mixpanelLoadPromise: Promise<OverridedMixpanel | null> | null = null;
let isInitialized = false;

const ATTRIBUTION_STORAGE_KEY = "os_attribution";
let visitAttribution: AttributionProps = {};

type QueuedOp = (mp: OverridedMixpanel) => void;

const pendingOps: QueuedOp[] = [];

export type { AttributionProps };

function flushPendingOps(mp: OverridedMixpanel) {
  while (pendingOps.length > 0) {
    const op = pendingOps.shift();

    try {
      op?.(mp);
    } catch {
      /* analytics must never throw */
    }
  }
}

function loadMixpanel(): Promise<OverridedMixpanel | null> {
  if (mixpanelInstance && isInitialized) return Promise.resolve(mixpanelInstance);

  if (!trackingEnabled() || !MIXPANEL_TOKEN || typeof window === "undefined") {
    return Promise.resolve(null);
  }

  if (mixpanelLoadPromise) return mixpanelLoadPromise;

  mixpanelLoadPromise = import("mixpanel-browser")
    .then((mod) => {
      const mp = mod.default;

      if (!isInitialized) {
        // Avoid running Mixpanel Session Replay simultaneously with Sentry Replay on /restaurantmap.
        const sentryReplayActive = Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN?.trim());

        const recordPercent =
          !sentryReplayActive && window.location.pathname.startsWith("/restaurantmap") ? 20 : 0;

        mp.init(MIXPANEL_TOKEN, {
          autocapture: false,
          track_pageview: false,
          record_sessions_percent: recordPercent,
          record_mask_all_text: true,
          record_mask_all_inputs: true,
          batch_requests: true,
          hooks: {
            before_send_events: (event) => ({
              ...event,
              properties: {
                ...sanitizeEventProperties(event.properties),
                // These are SDK transport/identity fields, not application form data.
                token: event.properties.token,
                distinct_id: event.properties.distinct_id,
                $device_id: event.properties.$device_id,
                $user_id: event.properties.$user_id,
                $insert_id: event.properties.$insert_id,
              },
            }),
          },
        });
        isInitialized = true;
      }

      mixpanelInstance = mp;
      flushPendingOps(mp);

      return mp;
    })
    .catch(() => {
      mixpanelLoadPromise = null;

      return null;
    });

  return mixpanelLoadPromise;
}

export function initMixpanel() {
  if (isInitialized || !trackingEnabled()) return;

  if (!MIXPANEL_TOKEN) return;
  void loadMixpanel();
}

function withMixpanel(op: QueuedOp) {
  if (mixpanelInstance && isInitialized) {
    try {
      op(mixpanelInstance);
    } catch {
      /* optional */
    }

    return;
  }

  if (pendingOps.length < 100) pendingOps.push(op);
  void loadMixpanel();
}

function readStoredAttribution(): AttributionProps {
  if (typeof window === "undefined") return {};

  try {
    const stored = localStorage.getItem(ATTRIBUTION_STORAGE_KEY);
    const parsed = stored ? JSON.parse(stored) : null;

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};

    return Object.fromEntries(
      [...ATTRIBUTION_KEYS, "landing_page", "landing_url"].flatMap((key) =>
        typeof parsed[key] === "string"
          ? [[key, key === "landing_url" ? safeAnalyticsUrl(parsed[key]) : parsed[key].slice(0, 500)]]
          : []
      )
    );
  } catch {
    return {};
  }
}

function writeStoredAttribution(props: AttributionProps) {
  try {
    localStorage.setItem(ATTRIBUTION_STORAGE_KEY, JSON.stringify(props));
  } catch {
    /* optional */
  }
}

export function getAttributionProperties(): AttributionProps {
  const stored = readStoredAttribution();

  if (stored.ref) return stored;

  let legacyRef: string | null = null;

  try {
    legacyRef = typeof window !== "undefined" ? localStorage.getItem("os_ref") : null;
  } catch {
    /* optional */
  }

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
    try {
      localStorage.setItem("os_ref", captured.ref);
    } catch {
      /* optional */
    }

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

  const sanitized = sanitizeEventProperties(nextAttribution);

  if (Object.keys(sanitized).length > 0 && trackingEnabled() && MIXPANEL_TOKEN) {
    withMixpanel((mp) => {
      mp.register(
        Object.fromEntries(
          Object.entries(sanitized).map(([key, value]) => [`first_touch_${key}`, value])
        )
      );

      for (const key of ATTRIBUTION_KEYS) mp.unregister(key);
    });
  }

  return sanitized as AttributionProps;
}

/** All destinations share sanitized context and event/session IDs. Analytics never blocks navigation. */
export function trackEvent(name: string, props?: Record<string, unknown>): Promise<void> {
  if (!trackingEnabled()) return Promise.resolve();

  if (mixpanelInstance && isInitialized && mixpanelInstance.has_opted_out_tracking()) {
    return Promise.resolve();
  }

  const firstTouch = Object.fromEntries(
    Object.entries(getAttributionProperties()).map(([key, value]) => [`first_touch_${key}`, value])
  );

  const context = analyticsContext({ ...firstTouch, ...visitAttribution, ...props });

  const send = (eventName: string, properties: Record<string, unknown>): Promise<void> => {
    fanOutAnalytics(eventName, properties);

    if (!MIXPANEL_TOKEN) return Promise.resolve();

    return new Promise((resolve) => {
      const timeout = setTimeout(resolve, 1500);

      const done = () => {
        clearTimeout(timeout);
        resolve();
      };

      withMixpanel((mp) => {
        if (mp.has_opted_out_tracking()) {
          done();

          return;
        }

        try {
          mp.track(
            eventName,
            { ...properties, $insert_id: properties.event_id },
            { send_immediately: true },
            done
          );
        } catch {
          done();
        }
      });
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
export function identifyUser(userId: string, traits?: Record<string, unknown>) {
  if (!trackingEnabled() || !MIXPANEL_TOKEN) return;

  withMixpanel((mp) => {
    const previous = mp.get_property("user_id");

    if (previous && previous !== userId) mp.reset();
    mp.identify(userId);
    mp.register({
      user_id: userId,
      ...(traits?.tier ? { user_tier: traits.tier, is_admin: traits.tier === "admin" } : {}),
      ...(traits?.subscription_status
        ? { subscription_status: traits.subscription_status }
        : {}),
    });

    if (traits) {
      mp.people.set(traits);
    }
  });
}

/**
 * Sets user properties only if they haven't been set before.
 * Useful for properties like signup_date that should never be overwritten.
 */
export function setOnceUserProps(props: Record<string, unknown>) {
  if (!trackingEnabled() || !MIXPANEL_TOKEN) return;
  withMixpanel((mp) => {
    mp.people.set_once(props);
  });
}

/**
 * Clears local Mixpanel identity/device state (use on sign out).
 */
export function resetMixpanelIdentity() {
  if (!mixpanelInstance || !isInitialized) return;

  if (mixpanelInstance.get_property("user_id") || mixpanelInstance.get_property("$user_id")) {
    mixpanelInstance.reset();
  }
}

/** Staff signed in: mark this browser (trackingEnabled() is false from now on) and stop any recording. */
export function stopInternalTracking() {
  markInternalDevice();
  pendingOps.length = 0;

  if (!mixpanelInstance || !isInitialized) return;

  try {
    mixpanelInstance.stop_session_recording();
  } catch {
    /* recorder not running */
  }
}

"use client";

import mixpanel from "mixpanel-browser";

const MIXPANEL_TOKEN = process.env.NEXT_PUBLIC_MIXPANEL_TOKEN;

let isInitialized = false;

export function initMixpanel() {
  if (isInitialized) return;

  if (!MIXPANEL_TOKEN) {
    console.warn("Mixpanel token not found — skipping init");
    return;
  }

  mixpanel.init(MIXPANEL_TOKEN, {
    autocapture: false,
    record_sessions_percent: 100,
    batch_requests: false,
  });
  isInitialized = true;
}

/**
 * Reads `?ref=` from URL on first visit, stores in localStorage as `os_ref`,
 * and registers as a Mixpanel super property so it's attached to every event.
 */
export function captureSource() {
  if (typeof window === "undefined") return;

  const params = new URLSearchParams(window.location.search);
  const ref = params.get("ref");

  if (ref) {
    localStorage.setItem("os_ref", ref);
    params.delete("ref");
    const newUrl = params.toString()
      ? `${window.location.pathname}?${params}`
      : window.location.pathname;
    window.history.replaceState({}, "", newUrl);
  }

  const storedRef = localStorage.getItem("os_ref");
  if (storedRef && isInitialized) {
    mixpanel.register({ ref: storedRef });
  }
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

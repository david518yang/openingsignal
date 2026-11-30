"use client";

import { track as vercelTrack } from "@vercel/analytics";
import { createSessionTracker } from "@/lib/analytics-session";
import {
  ANALYTICS_VERSION,
  analyticsEnabled,
  safeAnalyticsUrl,
  classifyOutboundHref,
  sanitizeEventProperties,
  shouldPersistEvent,
  toGa4EventName,
  toGa4Params,
} from "@/lib/analytics-core";
import { isInternalDevice } from "@/lib/internal-users";

const ANONYMOUS_ID_KEY = "os_anonymous_id";
const MAX_QUEUE = 200;
const FLUSH_MS = 700;
const MAX_BATCH = 8;

type LeadContext = {
  restaurant_id?: string | null;
  restaurant_name?: string | null;
};

type QueuedEvent = {
  event_id: string;
  event_name: string;
  event_time: string;
  anonymous_id: string;
  session_id: string;
  page_path: string;
  page_url: string;
  restaurant_id: string | null;
  restaurant_name: string | null;
  properties: Record<string, unknown>;
};

let authToken: string | null = null;
let leadContext: LeadContext = {};

type PendingEvent = { event: QueuedEvent; token: string | null; attempts: number };

const queue: PendingEvent[] = [];
let flushing = false;
let fallbackAnonymousId = "";
let identity: string | null = null;
const sessionTracker = createSessionTracker(() => sessionStorage, randomId);
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let linkTrackingAttached = false;


declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
  }
}

export function randomId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }

  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const value = Math.floor(Math.random() * 16);

    return (c === "x" ? value : (value & 3) | 8).toString(16);
  });
}

export function getAnonymousId() {
  if (typeof window === "undefined") return "";

  try {
    const existing = localStorage.getItem(ANONYMOUS_ID_KEY);

    if (existing) return existing;
    const created = randomId();
    localStorage.setItem(ANONYMOUS_ID_KEY, created);

    return created;
  } catch {
    return fallbackAnonymousId ||= randomId();
  }
}

export function trackingEnabled() {
  return typeof window !== "undefined" && analyticsEnabled(window.location.hostname,
    process.env.NEXT_PUBLIC_VERCEL_ENV, process.env.NEXT_PUBLIC_ANALYTICS_ENABLED) &&
    !isInternalDevice();
}

export function setAnalyticsAuthToken(token: string | null, userId: string | null = null) {
  // Never assign already queued events to a later login/account.
  if (identity && identity !== userId) {
    sessionTracker.reset();
    fallbackAnonymousId = randomId();

    try { localStorage.setItem(ANONYMOUS_ID_KEY, fallbackAnonymousId); } catch { /* optional */ }

    leadContext = {};
  }

  identity = userId;
  authToken = token;
}

export function setLeadTrackingContext(next: LeadContext) {
  leadContext = next;
}

export function applyGa4Campaign(props: Record<string, unknown>) {
  if (typeof window === "undefined" || typeof window.gtag !== "function") return;
  const campaign: Record<string, string> = {};

  if (typeof props.utm_source === "string") campaign.source = props.utm_source;

  if (typeof props.utm_medium === "string") campaign.medium = props.utm_medium;

  if (typeof props.utm_campaign === "string") campaign.name = props.utm_campaign;

  if (typeof props.utm_content === "string") campaign.content = props.utm_content;

  if (typeof props.utm_term === "string") campaign.term = props.utm_term;

  if (Object.keys(campaign).length === 0) return;
  window.gtag("set", { campaign });
}

export function sendToGa4(name: string, props?: Record<string, unknown>) {
  if (typeof window === "undefined" || typeof window.gtag !== "function") return;
  window.gtag("event", toGa4EventName(name), toGa4Params(props ?? {}));
}

export function sendToVercel(name: string, props?: Record<string, unknown>) {
  try {
    vercelTrack(toGa4EventName(name), toGa4Params(props ?? {}) as Record<string, string | number | boolean | undefined>);
  } catch {
    // Vercel Analytics is optional on local/dev.
  }
}

function currentPageContext() {
  if (typeof window === "undefined") {
    return { page_path: "", page_url: "" };
  }

  return {
    page_path: window.location.pathname,
    page_url: safeAnalyticsUrl(window.location.href),
  };
}

export async function flushQueue() {
  if (flushTimer) { clearTimeout(flushTimer); flushTimer = null; }

  if (flushing || !queue.length) return;
  flushing = true;
  // One authentication snapshot per batch, captured when each event happened.
  const token = queue[0].token;
  const batch: PendingEvent[] = [];
  let bytes = 0;

  while (queue.length && batch.length < MAX_BATCH && queue[0].token === token) {
    const size = new TextEncoder().encode(JSON.stringify(queue[0].event)).length;

    if (batch.length && bytes + size > 48_000) break;
    bytes += size;
    batch.push(queue.shift()!);
  }

  let retry = false;

  try {
    const response = await fetch("/api/analytics/events", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ events: batch.map((item) => item.event) }),
      keepalive: true,
      signal: AbortSignal.timeout(8000),
    });

    retry = response.status === 429 || response.status >= 500;
  } catch { retry = true; }

  if (retry) queue.unshift(...batch.filter((item) => ++item.attempts < 3));
  flushing = false;

  if (queue.length) scheduleFlush(retry ? 2000 : 50);
}

function scheduleFlush(delay = FLUSH_MS) {
  if (flushTimer) return;
  flushTimer = setTimeout(() => {
    void flushQueue();
  }, delay);
}

export function persistEngagementEvent(
  name: string,
  props?: Record<string, unknown>
) {
  if (typeof window === "undefined") return;
  const merged = sanitizeEventProperties(props);

  if (!shouldPersistEvent(name, merged)) return;

  if (queue.length >= MAX_QUEUE) return;

  const page = currentPageContext();
  queue.push({ token: authToken, attempts: 0, event: {
    event_id: String(merged.event_id),
    event_name: name,
    event_time: new Date().toISOString(),
    anonymous_id: getAnonymousId(),
    session_id: String(merged.analytics_session_id),
    page_path:
      typeof merged.page_path === "string" ? merged.page_path : page.page_path,
    page_url:
      typeof merged.page_url === "string" ? merged.page_url : page.page_url,
    restaurant_id:
      (typeof merged.restaurant_id === "string" && merged.restaurant_id) ||
      leadContext.restaurant_id ||
      null,
    restaurant_name:
      (typeof merged.restaurant_name === "string" && merged.restaurant_name) ||
      leadContext.restaurant_name ||
      null,
    properties: merged,
  } });

  if (queue.length >= MAX_BATCH) {
    void flushQueue();
  } else {
    scheduleFlush();
  }
}

export function analyticsContext(props?: Record<string, unknown>) {
  const session = sessionTracker.touch();

  return {
    isNewSession: session.isNew,
    properties: sanitizeEventProperties({
      ...props,
      ...currentPageContext(),
      ...leadContext,
      // Explicit lead context wins when ending one view while another is open.
      ...(props?.restaurant_id ? { restaurant_id: props.restaurant_id, restaurant_name: props.restaurant_name } : {}),
      event_id: randomId(),
      anonymous_id: getAnonymousId(),
      analytics_session_id: session.id,
      analytics_version: ANALYTICS_VERSION,
      environment: process.env.NEXT_PUBLIC_ANALYTICS_ENABLED === "true" &&
        !["openingsignal.com", "www.openingsignal.com"].includes(window.location.hostname) ? "test" : "production",
      is_authenticated: Boolean(identity),
    }),
  };
}

export function fanOutAnalytics(name: string, props: Record<string, unknown>) {
  sendToGa4(name, props);
  sendToVercel(name, props);
  persistEngagementEvent(name, props);
}

export function attachOutboundLinkTracking(
  track: (name: string, props?: Record<string, unknown>) => void
) {
  if (typeof document === "undefined" || linkTrackingAttached) return;
  linkTrackingAttached = true;

  document.addEventListener(
    "click",
    (event) => {
      const target = event.target;

      if (!(target instanceof Element)) return;
      const anchor = target.closest("a[href]");

      if (!(anchor instanceof HTMLAnchorElement)) return;

      const href = anchor.getAttribute("href");

      if (!href) return;

      const classified = classifyOutboundHref(href, window.location.origin);

      if (!classified?.track) return;

      const surface =
        anchor.closest("[data-analytics-surface]")?.getAttribute("data-analytics-surface") ||
        undefined;

      const restaurantId =
        anchor.closest("[data-analytics-lead-id]")?.getAttribute("data-analytics-lead-id") ||
        leadContext.restaurant_id ||
        undefined;

      track("Outbound Link Clicked", {
        url: classified.kind === "phone" || classified.kind === "email" ? undefined : safeAnalyticsUrl(anchor.href),
        link_host: classified.host,
        link_kind: classified.kind,
        link_surface: surface,
        restaurant_id: restaurantId,
        restaurant_name: leadContext.restaurant_name,
      });
    },
    true
  );

  const flush = () => {
    void flushQueue();
  };

  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush();
  });
}

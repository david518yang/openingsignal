"use client";

import { track as vercelTrack } from "@vercel/analytics";
import { getSupabaseClient } from "@/lib/supabase-client";
import {
  classifyOutboundHref,
  sanitizeEventProperties,
  shouldPersistEvent,
  toGa4EventName,
  toGa4Params,
} from "@/lib/analytics-core";

const ANONYMOUS_ID_KEY = "os_anonymous_id";
const SESSION_ID_KEY = "os_analytics_session";
const FLUSH_MS = 700;
const MAX_BATCH = 8;

type LeadContext = {
  restaurant_id?: string | null;
  restaurant_name?: string | null;
};

type QueuedEvent = {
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
const queue: QueuedEvent[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let linkTrackingAttached = false;
let persistCountWindow = { startedAt: 0, count: 0 };

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
  }
}

function randomId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `os_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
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
    return randomId();
  }
}

export function getAnalyticsSessionId() {
  if (typeof window === "undefined") return "";
  try {
    const existing = sessionStorage.getItem(SESSION_ID_KEY);
    if (existing) return existing;
    const created = randomId();
    sessionStorage.setItem(SESSION_ID_KEY, created);
    return created;
  } catch {
    return randomId();
  }
}

export function setAnalyticsAuthToken(token: string | null) {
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
    page_url: window.location.href,
  };
}

function canPersistMore() {
  const now = Date.now();
  if (now - persistCountWindow.startedAt > 60_000) {
    persistCountWindow = { startedAt: now, count: 0 };
  }
  if (persistCountWindow.count >= 40) return false;
  persistCountWindow.count += 1;
  return true;
}

async function resolveAuthToken() {
  if (authToken) return authToken;
  try {
    const supabase = getSupabaseClient();
    const session = supabase
      ? (await supabase.auth.getSession()).data.session
      : null;
    authToken = session?.access_token ?? null;
  } catch {
    authToken = null;
  }
  return authToken;
}

async function flushQueue() {
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  if (queue.length === 0) return;
  const events = queue.splice(0, MAX_BATCH);
  const token = await resolveAuthToken();

  try {
    await fetch("/api/analytics/events", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ events }),
      keepalive: true,
    });
  } catch (error) {
    console.warn("Engagement event persist failed:", error);
  }

  if (queue.length > 0) {
    scheduleFlush(50);
  }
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
  if (!canPersistMore()) return;

  const page = currentPageContext();
  queue.push({
    event_name: name,
    event_time: new Date().toISOString(),
    anonymous_id: getAnonymousId(),
    session_id: getAnalyticsSessionId(),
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
  });

  if (queue.length >= MAX_BATCH) {
    void flushQueue();
  } else {
    scheduleFlush();
  }
}

export function fanOutAnalytics(
  name: string,
  props?: Record<string, unknown>
) {
  const page = currentPageContext();
  const merged = {
    anonymous_id: getAnonymousId(),
    session_id: getAnalyticsSessionId(),
    page_path: page.page_path,
    page_url: page.page_url,
    ...leadContext,
    ...props,
  };
  sendToGa4(name, merged);
  sendToVercel(name, merged);
  persistEngagementEvent(name, merged);
}

function linkLabel(anchor: HTMLAnchorElement) {
  const text = anchor.getAttribute("aria-label") || anchor.textContent || "";
  return text.replace(/\s+/g, " ").trim().slice(0, 120);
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
        url: classified.kind === "phone" || classified.kind === "email" ? href : anchor.href,
        link_host: classified.host,
        link_kind: classified.kind,
        link_text: linkLabel(anchor) || undefined,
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

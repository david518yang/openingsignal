"use client";

import { useEffect, useState } from "react";
import { CALENDLY_DEMO_URL } from "@/lib/demo-links";
import { captureWarmLeadEvent } from "@/lib/marketing-capture";
import { getAttributionProperties, trackEvent } from "@/lib/mixpanel";

// ─────────────────────────────────────────────────────────────────────────────
// One funnel, three destinations.
//
//   Google Analytics  → anonymous acquisition + conversion counts by source.
//   Mixpanel          → behavioral depth per user (existing event names kept).
//   marketing_lead_events / HubSpot → named warm leads for sales follow-up.
//
// Every canonical funnel moment goes through this module so the three systems
// stay keyed to the same event taxonomy and the same first-touch attribution
// (utm_*, gclid, ref — captured once in lib/mixpanel.ts and reused here).
//
// Canonical GA event names (Key Events are marked in the GA admin UI):
//   demo_click, newsletter_signup, survey_started, survey_completed,
//   begin_checkout, checkout_confirmed, sign_up, login
// ─────────────────────────────────────────────────────────────────────────────

type GtagFn = (...args: unknown[]) => void;

function getGtag(): GtagFn | null {
  if (typeof window === "undefined") return null;
  const candidate = (window as { gtag?: unknown }).gtag;
  return typeof candidate === "function" ? (candidate as GtagFn) : null;
}

/** Fire a GA4 event. No-ops outside the browser or when GA isn't loaded (dev). */
export function trackGaEvent(
  name: string,
  params?: Record<string, unknown>,
) {
  getGtag()?.("event", name, params ?? {});
}

/**
 * Calendly demo link carrying the visitor's first-touch attribution so the
 * booking (and Calendly's own reporting/webhooks) can be tied back to the
 * original source. Falls back to identifying the site itself as the source.
 */
export function buildDemoUrl(ctaLocation: string): string {
  const url = new URL(CALENDLY_DEMO_URL);
  const attribution = getAttributionProperties();
  // The stored blob is written by MixpanelProvider, whose Suspense-deferred
  // effect can run after ours — fall back to the live URL params so a
  // first-visit-with-UTMs click still carries its source.
  const params =
    typeof window !== "undefined"
      ? new URLSearchParams(window.location.search)
      : new URLSearchParams();
  const utmSource = attribution.utm_source ?? params.get("utm_source");
  const utmMedium = attribution.utm_medium ?? params.get("utm_medium");
  const utmCampaign = attribution.utm_campaign ?? params.get("utm_campaign");

  url.searchParams.set("utm_source", utmSource ?? "openingsignal_site");
  url.searchParams.set("utm_medium", utmMedium ?? "website");
  if (utmCampaign) {
    url.searchParams.set("utm_campaign", utmCampaign);
  }
  url.searchParams.set("utm_content", ctaLocation);

  return url.toString();
}

/**
 * Hydration-safe Calendly URL for static <a href>: renders the bare link on
 * the server, upgrades to the attributed link after mount.
 */
export function useDemoUrl(ctaLocation: string): string {
  const [url, setUrl] = useState(CALENDLY_DEMO_URL);

  useEffect(() => {
    setUrl(buildDemoUrl(ctaLocation));
  }, [ctaLocation]);

  return url;
}

/**
 * The single entry point for demo CTA clicks — the site's primary conversion.
 * Fans out to GA (demo_click), Mixpanel (existing "CTA Clicked" name so
 * historical dashboards keep working), and — when the visitor is known — the
 * warm-lead pipeline (demo.intent → marketing_lead_events + HubSpot).
 */
export function trackDemoClick({
  location,
  email,
}: {
  location: string;
  email?: string | null;
}) {
  trackGaEvent("demo_click", { cta_location: location });
  void trackEvent("CTA Clicked", {
    cta_text: "Book a Demo",
    cta_location: location,
  });
  if (email) {
    captureWarmLeadEvent({
      eventType: "demo.intent",
      source: location,
      email,
      intent: "demo",
    });
  }
}

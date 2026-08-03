"use client";

import { getAttributionProperties } from "@/lib/mixpanel";

export type CaptureWarmLeadEventInput = {
  eventType: string;
  source?: string;
  email?: string | null;
  name?: string | null;
  companyName?: string | null;
  phone?: string | null;
  plan?: string | null;
  intent?: string | null;
  metadata?: Record<string, unknown>;
};

export function captureWarmLeadEvent(input: CaptureWarmLeadEventInput) {
  if (typeof window === "undefined") return;

  // Every warm lead carries the visitor's first-touch attribution (utm_*,
  // gclid, ref, landing page) so HubSpot/marketing_lead_events can answer
  // "which source produced this lead" without joining against Mixpanel.
  const attribution = getAttributionProperties();

  void fetch("/api/marketing/lead-capture", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    keepalive: true,
    body: JSON.stringify({
      event_type: input.eventType,
      source: input.source,
      email: input.email,
      name: input.name,
      company_name: input.companyName,
      phone: input.phone,
      page_path: window.location.pathname,
      plan: input.plan,
      intent: input.intent,
      metadata: {
        ...(Object.keys(attribution).length > 0 ? { attribution } : {}),
        ...input.metadata,
      },
    }),
  }).catch(() => {});
}

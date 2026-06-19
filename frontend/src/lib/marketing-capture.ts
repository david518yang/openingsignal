"use client";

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
      metadata: input.metadata,
    }),
  }).catch(() => {});
}

import "server-only";

import { syncHubSpotContact, type HubSpotSyncResult } from "@/lib/hubspot";
import { notifyWarmLeadEvent } from "@/lib/openclaw-notifications";
import { createServiceRoleClient } from "@/lib/supabase-server";

export type MarketingLeadEventInput = {
  eventType: string;
  source?: string | null;
  email?: string | null;
  name?: string | null;
  companyName?: string | null;
  phone?: string | null;
  pagePath?: string | null;
  userId?: string | null;
  plan?: string | null;
  intent?: string | null;
  metadata?: Record<string, unknown>;
};

export type MarketingLeadEventResult = {
  eventId: string | null;
  hubspot: HubSpotSyncResult;
  notificationStatuses: string[];
};

function clean(value: string | null | undefined) {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : null;
}

function normalizeEmail(value: string | null | undefined) {
  return clean(value)?.toLowerCase() ?? null;
}

export async function recordMarketingLeadEvent(
  input: MarketingLeadEventInput
): Promise<MarketingLeadEventResult> {
  const email = normalizeEmail(input.email);
  const supabase = createServiceRoleClient();

  const { data, error } = await supabase
    .from("marketing_lead_events")
    .insert({
      event_type: clean(input.eventType) ?? "marketing.lead",
      source: clean(input.source),
      email,
      name: clean(input.name),
      company_name: clean(input.companyName),
      phone: clean(input.phone),
      page_path: clean(input.pagePath),
      user_id: clean(input.userId),
      plan: clean(input.plan),
      intent: clean(input.intent),
      metadata: input.metadata ?? {},
    })
    .select("id")
    .single();

  if (error) throw new Error(error.message);

  const eventId =
    data && typeof (data as { id?: unknown }).id === "string"
      ? (data as { id: string }).id
      : null;

  const hubspot = await syncHubSpotContact({
    email,
    name: input.name,
    companyName: input.companyName,
    phone: input.phone,
  });

  const notificationResults = await notifyWarmLeadEvent({
    eventId,
    eventType: clean(input.eventType) ?? "marketing.lead",
    source: clean(input.source),
    email,
    name: clean(input.name),
    companyName: clean(input.companyName),
    phone: clean(input.phone),
    pagePath: clean(input.pagePath),
    userId: clean(input.userId),
    plan: clean(input.plan),
    intent: clean(input.intent),
    metadata: input.metadata ?? {},
    hubspotStatus: hubspot.status,
  });

  const notificationStatuses = notificationResults.map(
    (result) => `${result.target}:${result.status}`
  );

  if (eventId) {
    await supabase
      .from("marketing_lead_events")
      .update({
        hubspot_status: hubspot.status,
        hubspot_contact_id:
          hubspot.status === "synced" ? hubspot.contactId : null,
        hubspot_error:
          hubspot.status === "failed" || hubspot.status === "skipped"
            ? hubspot.reason
            : null,
        notified_at: new Date().toISOString(),
        notification_statuses: notificationStatuses,
      })
      .eq("id", eventId);
  }

  return { eventId, hubspot, notificationStatuses };
}

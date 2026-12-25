import { z } from "zod";

import { crmBackendOrigin } from "@/lib/crm/backend";

/** The backend makes up to four HubSpot calls for one lead. */
const REQUEST_TIMEOUT_MS = 25_000;

export type SalesMeeting = {
  title: string;
  /** Plain text. */
  notes: string;
  start: Date;
  end: Date;
  location: string | null;
};

export type SalesLead = {
  email: string | null;
  name?: string | null;
  companyName?: string | null;
  phone?: string | null;
  meeting?: SalesMeeting;
};

export type HubSpotSyncResult =
  | { status: "skipped"; reason: string }
  | { status: "synced"; contactId: string }
  | { status: "failed"; reason: string };

const savedSchema = z.object({ contact_id: z.string() });

/**
 * Sends a lead, and its demo if there is one, to our own sales HubSpot (not a customer's).
 * The backend holds the HubSpot token; see its `scripts/lib/crm/sales_leads.py`.
 */
export async function syncSalesLead(
  lead: SalesLead,
  request: typeof fetch = fetch,
): Promise<HubSpotSyncResult> {
  const email = lead.email?.trim().toLowerCase();

  if (!email) return { status: "skipped", reason: "missing email" };

  const origin = crmBackendOrigin();
  const secret = process.env.SALES_LEADS_SECRET?.trim();

  if (!origin || !secret) {
    return { status: "skipped", reason: "CRM_BACKEND_URL or SALES_LEADS_SECRET is not set" };
  }

  try {
    const response = await request(`${origin}/api/sales/leads`, {
      method: "POST",
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        name: lead.name,
        company: lead.companyName,
        phone: lead.phone,
        meeting: lead.meeting,
      }),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");

      return { status: "failed", reason: `Backend ${response.status}: ${detail.slice(0, 200)}` };
    }

    return { status: "synced", contactId: savedSchema.parse(await response.json()).contact_id };
  } catch (error) {
    return { status: "failed", reason: error instanceof Error ? error.message : String(error) };
  }
}

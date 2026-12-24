import "server-only";

import { createHubSpotCrm, type HubSpotContactInput } from "@/lib/hubspot-crm";

export type HubSpotSyncResult =
  | { status: "skipped"; reason: string }
  | { status: "synced"; contactId: string | null }
  | { status: "failed"; reason: string };

/** Our own sales HubSpot, not a customer's connected one. Null until its token is set. */
export function getSalesHubSpot() {
  const token = process.env.HUBSPOT_PRIVATE_APP_TOKEN?.trim();

  return token ? createHubSpotCrm(token) : null;
}

export async function syncHubSpotContact(
  input: Omit<HubSpotContactInput, "email"> & { email: string | null },
): Promise<HubSpotSyncResult> {
  const email = input.email?.trim().toLowerCase();

  if (!email) return { status: "skipped", reason: "missing email" };

  const hubspot = getSalesHubSpot();

  if (!hubspot) return { status: "skipped", reason: "HUBSPOT_PRIVATE_APP_TOKEN is not set" };

  try {
    return { status: "synced", contactId: await hubspot.saveContact({ ...input, email }) };
  } catch (error) {
    return { status: "failed", reason: error instanceof Error ? error.message : String(error) };
  }
}

import "server-only";

export type HubSpotContactInput = {
  email: string | null;
  name?: string | null;
  companyName?: string | null;
  phone?: string | null;
};

export type HubSpotSyncResult =
  | { status: "skipped"; reason: string }
  | { status: "synced"; contactId: string | null }
  | { status: "failed"; reason: string };

const DEFAULT_CONTACTS_UPSERT_URL =
  "https://api.hubapi.com/crm/v3/objects/contacts/batch/upsert";

function clean(value: string | null | undefined) {
  const trimmed = value?.trim();

  return trimmed && trimmed.length > 0 ? trimmed : null;
}

function splitName(name: string | null | undefined) {
  const normalized = clean(name);

  if (!normalized) return { firstName: null, lastName: null };

  const parts = normalized.split(/\s+/).filter(Boolean);

  if (parts.length === 1) return { firstName: parts[0], lastName: null };

  return {
    firstName: parts.slice(0, -1).join(" "),
    lastName: parts[parts.length - 1],
  };
}

export async function syncHubSpotContact(
  input: HubSpotContactInput
): Promise<HubSpotSyncResult> {
  const email = clean(input.email)?.toLowerCase() ?? null;

  if (!email) return { status: "skipped", reason: "missing email" };

  const token = clean(process.env.HUBSPOT_PRIVATE_APP_TOKEN);

  if (!token) {
    return { status: "skipped", reason: "HUBSPOT_PRIVATE_APP_TOKEN is not set" };
  }

  const properties: Record<string, string> = {
    email,
    lifecyclestage: "lead",
  };

  const { firstName, lastName } = splitName(input.name);
  const company = clean(input.companyName);
  const phone = clean(input.phone);

  if (firstName) properties.firstname = firstName;

  if (lastName) properties.lastname = lastName;

  if (company) properties.company = company;

  if (phone) properties.phone = phone;

  const url = clean(process.env.HUBSPOT_CONTACTS_UPSERT_URL) ?? DEFAULT_CONTACTS_UPSERT_URL;

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        inputs: [
          {
            id: email,
            idProperty: "email",
            properties,
          },
        ],
      }),
    });

    if (!response.ok) {
      const body = await response.text().catch(() => "");

      return {
        status: "failed",
        reason: `HubSpot ${response.status}: ${body.slice(0, 300)}`,
      };
    }

    const payload = (await response.json().catch(() => null)) as
      | { results?: Array<{ id?: string }> }
      | null;

    return {
      status: "synced",
      contactId: payload?.results?.[0]?.id ?? null,
    };
  } catch (error) {
    return {
      status: "failed",
      reason: error instanceof Error ? error.message : String(error),
    };
  }
}

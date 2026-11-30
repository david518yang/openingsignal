import { CrmError } from "./core";
import { HUBSPOT_CONTACT_FIELDS } from "./fields";

type RequestApi = (path: string, init: RequestInit) => Promise<Response>;

const setupError = () => new CrmError(
  "hubspot_properties",
  "HubSpot contact fields could not be prepared. Enable contact property permissions for the HubSpot app and reconnect, then retry.",
  422,
);

/** Preflight before any contact/company writes; never silently drop a field. */
export async function ensureHubSpotContactFields(api: RequestApi, contacts: Record<string, string>[]) {
  const required = HUBSPOT_CONTACT_FIELDS.filter(field => contacts.some(properties => properties[field.name]));

  if (!required.length) return;
  const response = await api("/crm/v3/properties/contacts", { method: "GET" });

  if (!response.ok) throw setupError();
  const body = await response.json();

  if (!Array.isArray(body?.results)) throw setupError();

  const existing = new Map<string, { type?: string; modificationMetadata?: { readOnlyValue?: boolean } }>(
    body.results.map((field: { name: string }) => [field.name, field]),
  );

  for (const field of required) {
    if (contacts.some(properties => (properties[field.name] || "").length > 65535))
      throw new CrmError("hubspot_properties", "This lead's contact details exceed HubSpot's field limit.", 422);
    const current = existing.get(field.name);

    if (current) {
      if (current.type !== "string" || current.modificationMetadata?.readOnlyValue) throw setupError();
      continue;
    }

    const created = await api("/crm/v3/properties/contacts", {
      method: "POST",
      body: JSON.stringify({ ...field, groupName: "contactinformation", type: "string", fieldType: "textarea" }),
    });

    if (created.status === 409) {
      const readback = await api(`/crm/v3/properties/contacts/${field.name}`, { method: "GET" });

      if (!readback.ok) throw setupError();
      const property = await readback.json();

      if (property.type !== "string" || property.modificationMetadata?.readOnlyValue) throw setupError();
    } else if (!created.ok) throw setupError();
  }
}

import { normalizeEmails, normalizePhoneNumbers } from "@/lib/restaurant-contacts";
import { getCuisineFact } from "@/lib/lead-analysis-facts";
import { evidenceState } from "@/lib/evidence-jurisdiction";
import { extractStreetAddress, hasStreetAddress } from "@/lib/location-quality";
import { collectNormalizedPersonContacts, UNKNOWN_PERSON_NAME } from "@/lib/person-contacts";
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";
export class CrmError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export type SalesforcePilot = { adminUserIds: string[]; teamId?: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function pilotConfig(
  env: Record<string, string | undefined> = process.env,
): SalesforcePilot {
  const adminUserIds = (env.SALESFORCE_ADMIN_USER_IDS || "")
    .split(",")
    .map((id) => id.trim().toLowerCase())
    .filter(Boolean);
  const teamId = env.SALESFORCE_PILOT_TEAM_ID?.trim().toLowerCase();
  if (
    adminUserIds.some((id) => !UUID.test(id)) ||
    (teamId && !UUID.test(teamId))
  ) {
    throw new CrmError(
      "pilot_not_configured",
      "Salesforce admin pilot configuration is invalid.",
      503,
    );
  }
  return { adminUserIds, teamId };
}
export function pilotAllows(
  pilot: SalesforcePilot,
  userId: string,
  teamId: string,
) {
  return Boolean(
    pilot.teamId &&
    pilot.teamId === teamId &&
    pilot.adminUserIds.includes(userId.toLowerCase()),
  );
}
export type SalesforceConfig = {
  pilot: SalesforcePilot;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  appOrigin: string;
  loginBaseUrl: string;
  apiVersion: string;
  encryptionKey: Buffer;
  cookieDomain?: string;
};
export function config(
  env: Record<string, string | undefined> = process.env,
): SalesforceConfig {
  const required = (name: string) => {
    const value = env[name]?.trim();
    if (!value)
      throw new CrmError(
        "not_configured",
        "Salesforce integration is not configured. Contact your administrator.",
        503,
      );
    return value;
  };
  const app = new URL(required("NEXT_PUBLIC_APP_URL"));
  const redirect = new URL(required("SALESFORCE_REDIRECT_URI"));
  for (const url of [app, redirect]) {
    if (
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      (url.protocol !== "https:" &&
        !(url.protocol === "http:" && url.hostname === "localhost"))
    ) {
      throw new CrmError(
        "not_configured",
        "Salesforce URL configuration is invalid.",
        503,
      );
    }
  }
  const loginBaseUrl =
    env.SALESFORCE_LOGIN_BASE_URL?.trim() || "https://login.salesforce.com";
  if (
    !["https://login.salesforce.com", "https://test.salesforce.com"].includes(
      loginBaseUrl,
    )
  )
    throw new CrmError(
      "not_configured",
      "Salesforce login configuration is invalid.",
      503,
    );
  const key = required("SALESFORCE_TOKEN_ENCRYPTION_KEY");
  const encryptionKey = Buffer.from(key, "base64");
  if (encryptionKey.length !== 32 || encryptionKey.toString("base64") !== key)
    throw new CrmError(
      "not_configured",
      "Salesforce encryption configuration is invalid.",
      503,
    );
  const apiVersion = env.SALESFORCE_API_VERSION || "67.0";
  if (!/^\d{2}\.0$/.test(apiVersion))
    throw new CrmError(
      "not_configured",
      "Salesforce API configuration is invalid.",
      503,
    );
  const cookieDomain = env.SALESFORCE_COOKIE_DOMAIN?.trim();
  if (
    cookieDomain &&
    (cookieDomain !== "openingsignal.com" ||
      [app, redirect].some(
        (url) =>
          url.protocol !== "https:" ||
          !(
            url.hostname === cookieDomain ||
            url.hostname.endsWith("." + cookieDomain)
          ),
      ))
  )
    throw new CrmError(
      "not_configured",
      "Salesforce cookie configuration is invalid.",
      503,
    );
  if (app.hostname !== redirect.hostname && !cookieDomain)
    throw new CrmError(
      "not_configured",
      "Salesforce callback requires a configured shared cookie domain.",
      503,
    );
  return {
    pilot: pilotConfig(env),
    clientId: required("SALESFORCE_CLIENT_ID"),
    clientSecret: required("SALESFORCE_CLIENT_SECRET"),
    redirectUri: redirect.href,
    appOrigin: app.origin,
    loginBaseUrl,
    apiVersion,
    encryptionKey,
    cookieDomain,
  };
}
export const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export function pkce() {
  const verifier = randomBytes(32).toString("base64url");
  return {
    verifier,
    challenge: createHash("sha256").update(verifier).digest("base64url"),
  };
}
export function encrypt(
  value: string,
  key: Buffer,
  teamId: string,
  namespace = "salesforce",
): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(`${namespace}:${teamId}`));
  const encrypted = Buffer.concat([
    cipher.update(value, "utf8"),
    cipher.final(),
  ]);
  return [
    "v1",
    iv.toString("base64url"),
    cipher.getAuthTag().toString("base64url"),
    encrypted.toString("base64url"),
  ].join(".");
}
export function decrypt(
  value: string,
  key: Buffer,
  teamId: string,
  namespace = "salesforce",
): string {
  try {
    const [version, iv, tag, body, extra] = value.split(".");
    if (version !== "v1" || !body || extra) throw new Error();
    const cipher = createDecipheriv(
      "aes-256-gcm",
      key,
      Buffer.from(iv, "base64url"),
    );
    cipher.setAAD(Buffer.from(`${namespace}:${teamId}`));
    cipher.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([
      cipher.update(Buffer.from(body, "base64url")),
      cipher.final(),
    ]).toString("utf8");
  } catch {
    throw new CrmError(
      "reconnect_required",
      "Salesforce authorization expired. Reconnect Salesforce.",
      409,
    );
  }
}
export function instanceUrl(value: unknown): string {
  let url: URL;
  try {
    if (typeof value !== "string") throw new Error();
    url = new URL(value);
  } catch {
    throw new CrmError(
      "invalid_salesforce_response",
      "Salesforce returned an invalid instance.",
      502,
    );
  }
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.port ||
    url.search ||
    url.hash ||
    url.pathname !== "/" ||
    !/^[a-z0-9.-]+\.salesforce\.com$/.test(url.hostname)
  )
    throw new CrmError(
      "invalid_salesforce_response",
      "Salesforce returned an invalid instance.",
      502,
    );
  return url.origin;
}
export function salesforceId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^(?:[a-zA-Z0-9]{15}|[a-zA-Z0-9]{18})$/.test(value)
  );
}
export function recordUrl(instance: unknown, id: unknown): string | undefined {
  if (!salesforceId(id)) return undefined;
  try {
    return `${instanceUrl(instance)}/${id}`;
  } catch {
    return undefined;
  }
}
const text = (value: unknown, max: number) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

// Keep whole names in the short field; Description retains every person and role.
function ownerNameSummary(names: string[]): string {
  const unique = Array.from(new Map(names.map(name => [name.toLowerCase(), name])).values());
  if (unique.join("; ").length <= 50) return unique.join("; ");
  for (let count = unique.length - 1; count > 0; count--) {
    const summary = `${unique.slice(0, count).join("; ")} (+${unique.length - count} more)`;
    if (summary.length <= 50) return summary;
  }
  // A single unusually long name must not become a different, truncated name.
  return "";
}
export function leadPayload(lead: Record<string, unknown>): Record<string, string> {
  const name = text(lead.restaurant_name, 255);
  if (!name)
    throw new CrmError(
      "invalid_lead",
      "This lead needs a restaurant name before export.",
    );
  // Company represents the saved business entity; LastName identifies the restaurant.
  const company = text(lead.business_entity_name, 255) || name;
  const street = hasStreetAddress(lead.address, lead.city, lead.state, lead.zip_code)
    ? extractStreetAddress(lead.address, lead.city, lead.state, lead.zip_code).slice(0, 255) : "";
  const city = text(lead.city, 40);
  const postalCode = text(lead.zip_code, 20);
  // Only a recognized US state establishes country; never send a dependent state alone.
  const stateCode = evidenceState({ state: lead.state });
  const people = collectNormalizedPersonContacts({ people: lead.people, phone_numbers: lead.phone_numbers, emails: lead.emails });
  const owners = people.filter(person => {
    const roles = [...(person.roles || []), person.role || ""].join(" ").toLowerCase().replace(/_/g, " ");
    return person.name !== UNKNOWN_PERSON_NAME &&
      !/property|landlord|registered agent/.test(roles) &&
      /\b(owner|operator|founder|proprietor|partner)\b/.test(roles);
  });
  const phones = normalizePhoneNumbers([
    ...normalizePhoneNumbers(lead.phone_numbers),
    ...people.filter(person => person.phone).map(person => ({ number: person.phone, person_name: person.name })),
  ]);
  const primary = phones.find(phone => !phone.person_name) || phones[0];
  const rawStatus = text(lead.operational_status, 100).replace(/_/g, " ");
  const status = /^(unknown|not available|unavailable|none|n\/a)$/i.test(rawStatus) ? "" : rawStatus;
  const picklistStatus = status.toLowerCase().replace(/\s+/g, " ");
  const ownerNames = ownerNameSummary(owners.map(person => person.name));
  const seenEmails = new Set<string>();
  const emails = normalizeEmails([
    ...normalizeEmails(lead.emails),
    ...people.filter(person => person.email).map(person => ({ address: person.email, person_name: person.name })),
  ]).map(email => ({ ...email, address: email.address!.trim() })).filter(email => {
    const key = email.address.toLowerCase();
    if (seenEmails.has(key)) return false;
    seenEmails.add(key);
    return true;
  });
  // Salesforce Email holds one address. Never truncate an address into a different one.
  const primaryEmail = emails.find(email => !email.person_name && email.address.length <= 80)
    || emails.find(email => email.address.length <= 80);
  const analysis = lead.lead_analysis_json;
  const cuisine = analysis && typeof analysis === "object" && !Array.isArray(analysis)
    ? getCuisineFact(analysis as Record<string, unknown>)?.value || ""
    : "";
  // Limit text without leaving a split Unicode surrogate at the boundary.
  const customText = (value: string) => value.slice(0, 50).replace(/[\uD800-\uDBFF]$/, "").trimEnd();
  const description = [
    ...(status ? [`Operational status: ${status}`] : []),
    ...owners.map(person => `${person.name} (${(person.roles?.length ? person.roles : [person.role || "owner/operator"]).map(role => role.replace(/_/g, " ")).join(", ")})`),
  ].join("\n");
  return {
    Company: company,
    LastName: name.slice(0, 80),
    LeadSource: "OpeningSignal",
    ...(street ? { Street: street } : {}),
    ...(city ? { City: city } : {}),
    ...(postalCode ? { PostalCode: postalCode } : {}),
    ...(stateCode ? { StateCode: stateCode, CountryCode: "US" } : {}),
    ...(primary ? { Phone: primary.number.slice(0, 40) } : {}),
    ...(primaryEmail ? { Email: primaryEmail.address } : {}),
    ...(picklistStatus === "pre open" || picklistStatus === "newly operational"
      ? { operational_status__c: picklistStatus } : {}),
    ...(ownerNames ? { Owner_Name__c: ownerNames } : {}),
    ...(cuisine ? { Cuisine__c: customText(cuisine) } : {}),
    ...(description ? { Description: description.slice(0, 32000) } : {}),
  };
}

export function exportLeadId(body: unknown): string {
  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    typeof (body as Record<string, unknown>).leadId !== "string" ||
    Object.keys(body).some((key) => key !== "leadId")
  )
    throw new CrmError("invalid_request", "Provide only a lead ID.");
  return (body as { leadId: string }).leadId;
}

const CRM_EXPORT_KEYS = new Set([
  "leadId",
  "lead_id",
  "restaurant_id",
  "restaurantId",
  "id",
  "listId",
  "static_list_id",
]);

function firstExportId(record: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return undefined;
}

/** Unified CRM export. BE #802 accepts restaurant_id / lead_id / leadId. */
export function parseCrmExportBody(body: unknown): {
  leadId: string;
  listId?: string;
} {
  if (!body || typeof body !== "object" || Array.isArray(body))
    throw new CrmError("invalid_request", "Provide a lead ID.");
  const record = body as Record<string, unknown>;
  if (Object.keys(record).some((key) => !CRM_EXPORT_KEYS.has(key)))
    throw new CrmError("invalid_request", "Provide only a lead ID.");
  const leadId = firstExportId(record, [
    "leadId",
    "lead_id",
    "restaurant_id",
    "restaurantId",
    "id",
  ]);
  if (!leadId) throw new CrmError("invalid_request", "Provide a lead ID.");
  const listId = firstExportId(record, ["listId", "static_list_id"]);
  if (listId === undefined) return { leadId };
  if (listId.length > 64)
    throw new CrmError("invalid_request", "Provide a HubSpot list id.");
  return { leadId, listId };
}

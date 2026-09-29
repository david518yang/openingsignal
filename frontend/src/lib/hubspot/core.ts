import { hubspotContactFields } from "./fields";
import {
  CrmError,
  decrypt,
  encrypt,
  hash,
  leadPayload,
  pkce,
  pilotConfig,
  type SalesforceConfig,
} from "@/lib/salesforce/core";

export { CrmError, hash, pkce };

export type HubSpotConfig = Omit<SalesforceConfig, "loginBaseUrl" | "apiVersion"> & {
  authorizeUrl: string;
  tokenUrl: string;
  apiBase: string;
};

export function hubspotConfig(
  env: Record<string, string | undefined> = process.env,
): HubSpotConfig {
  const required = (name: string, fallback?: string) => {
    const value = env[name]?.trim() || fallback?.trim();
    if (!value)
      throw new CrmError(
        "not_configured",
        "HubSpot integration is not configured. Contact your administrator.",
        503,
      );
    return value;
  };
  const app = new URL(required("NEXT_PUBLIC_APP_URL"));
  const redirect = new URL(required("HUBSPOT_REDIRECT_URI"));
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
        "HubSpot URL configuration is invalid.",
        503,
      );
    }
  }
  const key = required(
    "HUBSPOT_TOKEN_ENCRYPTION_KEY",
    env.SALESFORCE_TOKEN_ENCRYPTION_KEY,
  );
  const encryptionKey = Buffer.from(key, "base64");
  if (encryptionKey.length !== 32 || encryptionKey.toString("base64") !== key)
    throw new CrmError(
      "not_configured",
      "HubSpot encryption configuration is invalid.",
      503,
    );
  const cookieDomain =
    env.HUBSPOT_COOKIE_DOMAIN?.trim() || env.SALESFORCE_COOKIE_DOMAIN?.trim();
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
      "HubSpot cookie configuration is invalid.",
      503,
    );
  if (app.hostname !== redirect.hostname && !cookieDomain)
    throw new CrmError(
      "not_configured",
      "HubSpot callback requires a configured shared cookie domain.",
      503,
    );
  return {
    pilot: pilotConfig(env),
    clientId: required("HUBSPOT_CLIENT_ID"),
    clientSecret: required("HUBSPOT_CLIENT_SECRET"),
    redirectUri: redirect.href,
    appOrigin: app.origin,
    encryptionKey,
    cookieDomain,
    authorizeUrl: "https://app.hubspot.com/oauth/authorize",
    tokenUrl: "https://api.hubapi.com/oauth/v1/token",
    apiBase: "https://api.hubapi.com",
  };
}

export const encryptHubSpot = (value: string, key: Buffer, teamId: string) =>
  encrypt(value, key, teamId, "hubspot");
export const decryptHubSpot = (value: string, key: Buffer, teamId: string) =>
  decrypt(value, key, teamId, "hubspot");

export function hubspotRecordUrl(portalId: string, contactId: string): string {
  return `https://app.hubspot.com/contacts/${portalId}/contact/${contactId}`;
}

export function hubspotPortalId(value: unknown): value is string {
  return typeof value === "string" && /^\d+$/.test(value);
}

export const HUBSPOT_SCOPES = [
  "crm.objects.contacts.read",
  "crm.objects.contacts.write",
  "crm.objects.companies.read",
  "crm.objects.companies.write",
  "crm.schemas.contacts.read",
  "crm.schemas.contacts.write",
  "oauth",
].join(" ");

export const BUSINESS_CONTACT_TITLE = "Business contact (owner not identified)";

/** One Company per lead and one Contact per outreach person (at most three).
 * Without a known person, one clearly labeled business contact stands in. It is
 * also added when people are known but none has an email and the business does. */
export function contactCompanyPayload(lead: Record<string, unknown>): {
  company: Record<string, string>;
  contacts: Record<string, string>[];
} {
  const mapped = leadPayload(lead);
  const details = hubspotContactFields(lead);
  const shared = {
    ...details.fields,
    ...(details.website ? { website: details.website } : {}),
    company: mapped.Company,
  };
  const businessContact = {
    lastname: mapped.LastName,
    jobtitle: BUSINESS_CONTACT_TITLE,
    ...shared,
    ...(details.email ? { email: details.email } : {}),
    ...(details.businessPhone ? { phone: details.businessPhone } : {}),
    ...(details.businessSources ? { openingsignal_contact_sources: details.businessSources } : {}),
  };
  const people = details.people.map(person => ({
    ...(person.firstname ? { firstname: person.firstname } : {}),
    ...(person.lastname ? { lastname: person.lastname } : {}),
    jobtitle: person.jobtitle,
    ...shared,
    ...(person.email ? { email: person.email } : {}),
    ...(person.phone ? { phone: person.phone } : {}),
    openingsignal_contact_sources: person.sources,
  }));
  // HubSpot companies have no email field. When no person has an email, the
  // business inbox still needs a contact so the lead can be emailed.
  const contacts = !people.length ? [businessContact]
    : details.email && !people.some(person => person.email) ? [...people, businessContact]
      : people;
  return {
    company: {
      name: mapped.Company,
      ...(details.phone ? { phone: details.phone } : {}),
      ...(details.website ? { website: details.website } : {}),
      ...(mapped.Street ? { address: mapped.Street } : {}),
      ...(mapped.City ? { city: mapped.City } : {}),
      ...(mapped.StateCode ? { state: mapped.StateCode } : {}),
      ...(mapped.PostalCode ? { zip: mapped.PostalCode } : {}),
      ...(mapped.Description ? { description: mapped.Description.slice(0, 65535) } : {}),
    },
    contacts,
  };
}

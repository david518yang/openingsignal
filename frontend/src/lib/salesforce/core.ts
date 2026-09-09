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
export function encrypt(value: string, key: Buffer, teamId: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(`salesforce:${teamId}`));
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
export function decrypt(value: string, key: Buffer, teamId: string): string {
  try {
    const [version, iv, tag, body, extra] = value.split(".");
    if (version !== "v1" || !body || extra) throw new Error();
    const cipher = createDecipheriv(
      "aes-256-gcm",
      key,
      Buffer.from(iv, "base64url"),
    );
    cipher.setAAD(Buffer.from(`salesforce:${teamId}`));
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
export function leadPayload(
  lead: Record<string, unknown>,
  appOrigin: string,
  website?: string,
): Record<string, string> {
  const name = text(lead.restaurant_name, 255);
  if (!name)
    throw new CrmError(
      "invalid_lead",
      "This lead needs a restaurant name before export.",
    );
  const payload: Record<string, string> = {
    Company: name,
    LastName: name.slice(0, 80),
  };
  for (const [column, field, limit] of [
    ["address", "Street", 255],
    ["city", "City", 40],
    ["state", "State", 80],
    ["zip_code", "PostalCode", 20],
  ] as const) {
    const value = text(lead[column], limit);
    if (value) payload[field] = value;
  }
  const phones = Array.isArray(lead.phone_numbers) ? lead.phone_numbers : [];
  const phone = phones.find(
    (p) => p && typeof p.number === "string" && /\d/.test(p.number),
  );
  if (phone) payload.Phone = text(phone.number, 40);
  if (website) {
    try {
      const url = new URL(website);
      if (
        ["https:", "http:"].includes(url.protocol) &&
        !url.username &&
        !url.password
      )
        payload.Website = url.href.slice(0, 255);
    } catch {
      /* Optional malformed source omitted. */
    }
  }
  const estimate = lead.opening_estimate_json as Record<string, unknown> | null;
  const analysis = lead.lead_analysis_json as Record<string, unknown> | null;
  payload.Description = [
    "OpeningSignal lead",
    `OpeningSignal: ${appOrigin}/restaurantmap?id=${encodeURIComponent(String(lead.id))}`,
    text(lead.operational_status, 80) &&
      `Status: ${text(lead.operational_status, 80)}`,
    estimate &&
      text(estimate.estimate_range_start, 100) &&
      `Estimated opening: ${text(estimate.estimate_range_start, 100)}${text(estimate.estimate_range_end, 100) ? " to " + text(estimate.estimate_range_end, 100) : ""}`,
    text(analysis?.brief, 1500),
  ]
    .filter(Boolean)
    .join("\n")
    .slice(0, 2000);
  return payload;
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

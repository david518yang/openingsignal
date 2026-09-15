/**
 * FM-OS-199 — HubSpot app credentials via the CRM settings upsert.
 *
 * Contract (FastAPI CRM `hs-settings-be`, extends the existing route):
 *
 *   PATCH /api/integrations/hubspot/settings
 *     { client_id?, client_secret?, redirect_uri?, static_list_id? }
 *     omit = leave unchanged · null / "" = clear · client_secret is write-only
 *
 *   Response / GET /api/integrations/crm → hubspot.settings
 *     { client_id, client_secret_set, redirect_uri, static_list_id, source }
 *
 * The secret is stored encrypted by the CRM backend and never read back.
 * This module is browser-safe (no Node imports) and is shared by the client
 * form, the Next proxy route, and tests.
 */

export const HUBSPOT_REDIRECT_PATH = "/api/integrations/hubspot/connect";
export const DEFAULT_HUBSPOT_REDIRECT_URI = `https://api.openingsignal.com${HUBSPOT_REDIRECT_PATH}`;

/** Masked read model. Never carries the secret itself. */
export type HubSpotSettings = {
  clientId: string;
  clientSecretSet: boolean;
  redirectUri: string;
  staticListId: string;
  source: "team" | "env" | null;
};

/** Wire body for PATCH. `client_secret` is only ever sent, never received. */
export type HubSpotSettingsPatch = {
  client_id?: string | null;
  client_secret?: string | null;
  redirect_uri?: string | null;
  static_list_id?: string | null;
};

/** Browser form state. A blank `clientSecret` keeps the stored secret. */
export type HubSpotSettingsForm = {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  staticListId: string;
};

const SECRET_KEYS = new Set([
  "client_secret",
  "clientSecret",
  "client_secret_encrypted",
  "clientSecretEncrypted",
]);

export function emptyHubSpotSettings(): HubSpotSettings {
  return {
    clientId: "",
    clientSecretSet: false,
    redirectUri: "",
    staticListId: "",
    source: null,
  };
}

/** Default callback for the HubSpot app: CRM origin + connect path. */
export function hubspotRedirectUriFor(origin?: string | null): string {
  if (!origin) return DEFAULT_HUBSPOT_REDIRECT_URI;
  try {
    const url = new URL(origin);
    if (!isAllowedRedirectOrigin(url)) return DEFAULT_HUBSPOT_REDIRECT_URI;
    return `${url.origin}${HUBSPOT_REDIRECT_PATH}`;
  } catch {
    return DEFAULT_HUBSPOT_REDIRECT_URI;
  }
}

function isAllowedRedirectOrigin(url: URL): boolean {
  return (
    url.protocol === "https:" ||
    (url.protocol === "http:" && url.hostname === "localhost")
  );
}

/** `null` when valid, otherwise a user-facing reason. */
export function redirectUriProblem(value: string): string | null {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return "Redirect URI must be an absolute URL.";
  }
  if (!isAllowedRedirectOrigin(url))
    return "Redirect URI must use https (http is allowed only for localhost).";
  if (url.username || url.password)
    return "Redirect URI must not include credentials.";
  if (url.search || url.hash)
    return "Redirect URI must not include a query string or fragment.";
  return null;
}

function str(value: unknown): string {
  return typeof value === "string" ? value : "";
}

/**
 * Accepts `{ settings: {...} }`, a flat settings object, snake or camelCase,
 * and the legacy `{ ok, static_list_id }` stub. Returns `null` when the
 * payload carries no settings at all. The secret is never read.
 */
export function normalizeHubSpotSettings(raw: unknown): HubSpotSettings | null {
  if (!raw || typeof raw !== "object") return null;
  const outer = raw as Record<string, unknown>;
  const data =
    outer.settings && typeof outer.settings === "object"
      ? (outer.settings as Record<string, unknown>)
      : outer;
  const known = [
    "client_id",
    "clientId",
    "client_secret_set",
    "clientSecretSet",
    "redirect_uri",
    "redirectUri",
    "static_list_id",
    "staticListId",
  ];
  if (!known.some((key) => key in data)) return null;
  const source = data.source ?? data.credentialsSource;
  return {
    clientId: str(data.client_id ?? data.clientId).trim(),
    clientSecretSet: Boolean(data.client_secret_set ?? data.clientSecretSet),
    redirectUri: str(data.redirect_uri ?? data.redirectUri).trim(),
    staticListId: str(data.static_list_id ?? data.staticListId).trim(),
    source: source === "team" || source === "env" ? source : null,
  };
}

/** Seed the form from the masked read model; the secret field starts blank. */
export function hubspotSettingsForm(
  settings: HubSpotSettings | null,
  defaultRedirectUri = DEFAULT_HUBSPOT_REDIRECT_URI,
): HubSpotSettingsForm {
  return {
    clientId: settings?.clientId ?? "",
    clientSecret: "",
    redirectUri: settings?.redirectUri || defaultRedirectUri,
    staticListId: settings?.staticListId ?? "",
  };
}

/** Browser-side validation before PATCH. `null` when the form can be sent. */
export function hubspotSettingsFormProblem(
  form: HubSpotSettingsForm,
  current: HubSpotSettings | null,
): string | null {
  const clientId = form.clientId.trim();
  const secret = form.clientSecret.trim();
  const redirectUri = form.redirectUri.trim();
  if (/\s/.test(clientId)) return "Client ID must not contain spaces.";
  if (secret && !clientId) return "Enter the Client ID that goes with this secret.";
  if (clientId && !secret && !current?.clientSecretSet)
    return "Enter the Client Secret for this HubSpot app.";
  if (redirectUri) {
    const problem = redirectUriProblem(redirectUri);
    if (problem) return problem;
  } else if (clientId) {
    return "Enter the Redirect URI registered on the HubSpot app.";
  }
  return null;
}

/**
 * Build a partial PATCH: only fields that differ from the loaded settings are
 * sent, so an untouched secret is never cleared. Blank values clear a stored
 * value with an explicit `null`. The secret is included only when typed.
 */
export function hubspotSettingsPatch(
  form: HubSpotSettingsForm,
  current: HubSpotSettings | null,
): HubSpotSettingsPatch {
  const base = current ?? emptyHubSpotSettings();
  const patch: HubSpotSettingsPatch = {};
  const clientId = form.clientId.trim();
  if (clientId !== base.clientId) patch.client_id = clientId || null;
  const redirectUri = form.redirectUri.trim();
  if (redirectUri !== base.redirectUri) patch.redirect_uri = redirectUri || null;
  const staticListId = form.staticListId.trim();
  if (staticListId !== base.staticListId)
    patch.static_list_id = staticListId || null;
  const secret = form.clientSecret.trim();
  if (secret) patch.client_secret = secret;
  return patch;
}

export function isEmptyPatch(patch: HubSpotSettingsPatch): boolean {
  return Object.keys(patch).length === 0;
}

/** True when the PATCH touches OAuth app credentials rather than only the list stub. */
export function patchTouchesCredentials(patch: HubSpotSettingsPatch): boolean {
  return (
    patch.client_id !== undefined ||
    patch.client_secret !== undefined ||
    patch.redirect_uri !== undefined
  );
}

/**
 * Server-side body validation for the Next route (local adapter and the
 * proxy's pre-flight). Unknown keys are dropped; nothing is logged.
 */
export function parseHubSpotSettingsBody(
  body: unknown,
): { patch: HubSpotSettingsPatch } | { error: string } {
  if (!body || typeof body !== "object" || Array.isArray(body))
    return { error: "Provide HubSpot settings." };
  const data = body as Record<string, unknown>;
  const patch: HubSpotSettingsPatch = {};
  for (const key of ["client_id", "redirect_uri", "static_list_id"] as const) {
    if (!(key in data)) continue;
    const value = data[key];
    if (value === null || value === "") {
      patch[key] = null;
      continue;
    }
    if (typeof value !== "string") return { error: `${key} must be a string.` };
    patch[key] = value.trim() || null;
  }
  if ("client_secret" in data) {
    const value = data.client_secret;
    if (value === null || value === "") patch.client_secret = null;
    else if (typeof value !== "string")
      return { error: "client_secret must be a string." };
    else patch.client_secret = value;
  }
  if (patch.client_id && /\s/.test(patch.client_id))
    return { error: "client_id must not contain whitespace." };
  if (patch.redirect_uri) {
    const problem = redirectUriProblem(patch.redirect_uri);
    if (problem) return { error: problem };
  }
  return { patch };
}

/**
 * Defense in depth for anything echoed to the browser: strip every secret key
 * from a JSON payload, however deep. The CRM backend must never return the
 * secret; this guarantees the Next proxy cannot leak it even if it did.
 */
export function redactHubSpotSecret<T>(value: T): T {
  if (Array.isArray(value))
    return value.map((item) => redactHubSpotSecret(item)) as T;
  if (!value || typeof value !== "object") return value;
  const out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    if (SECRET_KEYS.has(key)) continue;
    out[key] = redactHubSpotSecret(item);
  }
  return out as T;
}

import { getSupabaseClient } from "@/lib/supabase-client";
import type { JsonObject } from "@/lib/json-value";

export type SalesforceExport = {
  status: "exported" | "pending" | "uncertain";
  recordId?: string;
  recordUrl?: string;
  alreadyExported?: boolean;
};

export type SalesforceStatus = {
  featureEnabled: boolean;
  pilotAdmin?: boolean;
  connected: boolean;
  canManage: boolean;
  teamAvailable: boolean;
  requiresReconnect: boolean;
  connection?: { salesforceOrgId?: string } | null;
  export?: SalesforceExport | null;
};

export class SalesforceRequestError extends Error {
  constructor(message: string, public code: string) { super(message); }
}

export async function salesforceRequest<T>(action: string, body?: JsonObject): Promise<T> {
  const client = getSupabaseClient();
  const session = client ? (await client.auth.getSession()).data.session : null;

  if (!session) throw new SalesforceRequestError("Sign in to use Salesforce.", "unauthorized");

  const response = await fetch(`/api/integrations/salesforce/${action}`, {
    method: body ? "POST" : "GET",
    credentials: "same-origin",
    cache: "no-store",
    headers: { Authorization: `Bearer ${session.access_token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  const data = await response.json().catch(() => null);

  if (!response.ok)
    throw new SalesforceRequestError(
      data?.error || "Salesforce is unavailable. Please try again.",
      data?.code || data?.error_code || "unavailable",
    );

  return data as T;
}

// Defense in depth: external record links must remain ordinary Salesforce HTTPS URLs.
export function safeSalesforceRecordUrl(value?: string): string | undefined {
  if (!value) return undefined;

  try {
    const url = new URL(value);

    if (url.protocol !== "https:" || url.username || url.password || url.port || url.search || url.hash) return undefined;

    if (!url.hostname.endsWith(".salesforce.com")) return undefined;

    if (!/^\/[a-zA-Z0-9]{15}(?:[a-zA-Z0-9]{3})?$/.test(url.pathname) && !/^\/lightning\/r\/Lead\/[a-zA-Z0-9]{15}(?:[a-zA-Z0-9]{3})?\/view$/.test(url.pathname)) return undefined;

    return url.href;
  } catch { return undefined; }
}

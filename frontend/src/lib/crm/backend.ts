import { NextResponse } from "next/server";

const FORWARDED = ["authorization", "cookie", "content-type", "accept"] as const;

export type SalesforceBackendAction =
  | "connect"
  | "callback"
  | "status"
  | "export"
  | "disconnect";

/**
 * FastAPI CRM origin. When unset, Next adapters serve CRM providers locally
 * so Settings and export stay reviewable before backend deployment.
 */
export function crmBackendOrigin(
  env: Record<string, string | undefined> = process.env,
): string | null {
  const raw =
    env.CRM_BACKEND_URL?.trim() || env.OPENINGSIGNAL_BACKEND_URL?.trim();

  if (!raw) return null;

  try {
    const url = new URL(raw);

    if (
      url.protocol !== "https:" &&
      !(url.protocol === "http:" && url.hostname === "localhost")
    )
      return null;

    return url.origin;
  } catch {
    return null;
  }
}

/**
 * FM-OS-196 Salesforce cutover contract. OAuth and status keep their
 * provider-specific routes; exports are selected by the shared active CRM.
 */
export function salesforceBackendPath(
  action: SalesforceBackendAction,
): string {
  return action === "export"
    ? "/api/integrations/crm/export"
    : `/api/integrations/salesforce/${action}`;
}

/** Use the BE response unless the route is missing or the origin is down. */
export function shouldTrustCrmBackendStatus(status: number): boolean {
  return status !== 404 && status < 500;
}

/** Host-only cookie on Vercel; drop an upstream Domain= so PKCE binding sticks. */
export function rewriteUpstreamCookie(cookie: string): string {
  return cookie
    .split(";")
    .map((part) => part.trim())
    .filter((part) => part && !/^domain=/i.test(part))
    .join("; ");
}

/** Forwards a cloned Fetch `Request` — `clone()` is not a `NextRequest`. */
export async function proxyCrmBackend(
  request: Request,
  pathname: string,
  options?: { search?: string },
): Promise<NextResponse | null> {
  const origin = crmBackendOrigin();

  if (!origin) return null;
  const url = new URL(pathname, origin);
  url.search = options?.search ?? new URL(request.url).search;
  const headers = new Headers();

  for (const name of FORWARDED) {
    const value = request.headers.get(name);

    if (value) headers.set(name, value);
  }

  let body: string | undefined;

  if (request.method !== "GET" && request.method !== "HEAD") {
    body = await request.text();

    if (body && !headers.has("content-type"))
      headers.set("content-type", "application/json");
  }

  let upstream: Response;

  try {
    upstream = await fetch(url, {
      method: request.method,
      headers,
      body,
      redirect: "manual",
      cache: "no-store",
    });
  } catch {
    return null;
  }

  if (!shouldTrustCrmBackendStatus(upstream.status)) return null;

  const out = new Headers({
    "cache-control": "no-store",
    "referrer-policy": "no-referrer",
  });

  const contentType = upstream.headers.get("content-type");

  if (contentType) out.set("content-type", contentType);
  const location = upstream.headers.get("location");

  if (location) out.set("location", location);

  const cookies =
    typeof upstream.headers.getSetCookie === "function"
      ? upstream.headers.getSetCookie()
      : [];

  for (const cookie of cookies)
    out.append("set-cookie", rewriteUpstreamCookie(cookie));

  return new NextResponse(upstream.body, {
    status: upstream.status,
    headers: out,
  });
}

import { NextRequest, NextResponse } from "next/server";
import { requireRestaurantMapAccess } from "@/lib/server-plan-access";
import type { PlanZipScope } from "@/lib/plan-zip-scope";

type AuthSuccess = {
  ok: true;
  userId: string;
  /** Metros of a Local or Regional plan; null = every ZIP. */
  zipScope: PlanZipScope | null;
};

type AuthFailure = {
  ok: false;
  response: NextResponse;
};

export type AuthResult = AuthSuccess | AuthFailure;

function uniqueStrings(values: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];

  for (const value of values) {
    if (seen.has(value)) continue;
    seen.add(value);
    out.push(value);
  }

  return out;
}

function getModalBaseEndpoint(): string | null {
  return (
    process.env.MODAL_API_ENDPOINT?.trim() ||
    process.env.NEXT_PUBLIC_MODAL_ENDPOINT?.trim() ||
    null
  );
}

function deriveSiblingEndpoint(base: string, action: "discover" | "start"): string {
  const trimmed = base.replace(/\/+$/, "");

  if (trimmed.endsWith("/discover")) {
    return `${trimmed.slice(0, -"/discover".length)}/${action}`;
  }

  if (trimmed.endsWith("/start")) {
    return `${trimmed.slice(0, -"/start".length)}/${action}`;
  }

  return `${trimmed}/${action}`;
}

export function getDiscoverEndpointCandidates(): string[] {
  const explicit = process.env.MODAL_DISCOVER_ENDPOINT?.trim() || "";
  const base = getModalBaseEndpoint();
  const derived = base ? deriveSiblingEndpoint(base, "discover") : "";

  return uniqueStrings([explicit, derived].filter(Boolean));
}

export function getStartEndpointCandidates(): string[] {
  const explicit = process.env.MODAL_START_ENDPOINT?.trim() || "";
  const base = getModalBaseEndpoint();
  const derived = base ? deriveSiblingEndpoint(base, "start") : "";
  const legacy = base || "";

  return uniqueStrings([explicit, derived, legacy].filter(Boolean));
}

export async function authenticateTerritoryRequest(
  request: NextRequest
): Promise<AuthResult> {
  const access = await requireRestaurantMapAccess(request);

  if (!access.ok) return access;

  return {
    ok: true,
    userId: access.user.id,
    zipScope: access.zipScope,
  };
}

export function normalizeZipcodes(input: unknown): string[] {
  const raw = Array.isArray(input)
    ? input.map((value) => String(value ?? ""))
    : typeof input === "string"
      ? (input.match(/(?<!\d)\d{5}(?!\d)/g) ?? [])
      : [];

  const normalized = raw
    .map((value) => String(value ?? "").trim())
    .filter((value) => /^\d{5}$/.test(value));

  return uniqueStrings(normalized);
}

export async function postToModalWithCandidates(
  candidates: string[],
  payload: Record<string, unknown>
): Promise<{ ok: true; data: unknown } | { ok: false; response: NextResponse }> {
  if (candidates.length === 0) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Modal endpoint not configured" },
        { status: 500 }
      ),
    };
  }

  let lastStatus = 502;
  let lastError = "Failed to reach Modal backend";
  let lastDetails = "";

  for (let i = 0; i < candidates.length; i += 1) {
    const endpoint = candidates[i];

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const responseText = await response.text();

      if (!response.ok) {
        lastStatus = response.status;
        lastError = "Failed to create territory job";
        lastDetails = responseText || response.statusText;

        const shouldTryNext = response.status === 404 && i < candidates.length - 1;

        if (shouldTryNext) continue;

        return {
          ok: false,
          response: NextResponse.json(
            {
              error: lastError,
              details: lastDetails,
            },
            { status: lastStatus }
          ),
        };
      }

      try {
        const data = responseText ? JSON.parse(responseText) : {};

        return { ok: true, data };
      } catch {
        return {
          ok: false,
          response: NextResponse.json(
            { error: "Invalid response from Modal backend" },
            { status: 502 }
          ),
        };
      }
    } catch (error) {
      lastStatus = 502;
      lastError = "Failed to reach Modal backend";
      lastDetails = error instanceof Error ? error.message : "Unknown network error";
    }
  }

  return {
    ok: false,
    response: NextResponse.json(
      { error: lastError, details: lastDetails },
      { status: lastStatus }
    ),
  };
}

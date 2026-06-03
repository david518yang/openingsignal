import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase-server";

type AuthSuccess = {
  ok: true;
  userId: string;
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
  const authHeader = request.headers.get("authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Unauthorized - missing or invalid authorization header" },
        { status: 401 }
      ),
    };
  }

  const token = authHeader.slice("Bearer ".length);
  const supabase = createServerClient(token);

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser(token);

  if (authError || !user) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Unauthorized - invalid token" },
        { status: 401 }
      ),
    };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("tier")
    .eq("user_id", user.id)
    .maybeSingle();

  if (profileError) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Failed to fetch user profile" },
        { status: 500 }
      ),
    };
  }

  if (!profile) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error:
            "User profile not found. Please sign out and sign in again to create your profile.",
        },
        { status: 403 }
      ),
    };
  }

  const normalizedTier = String(profile.tier ?? "").trim().toLowerCase();
  if (!["pro", "basic", "max", "team", "trial", "admin"].includes(normalizedTier)) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: "A paid plan is required to create territory jobs. Please subscribe or upgrade.",
        },
        { status: 403 }
      ),
    };
  }

  return {
    ok: true,
    userId: user.id,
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

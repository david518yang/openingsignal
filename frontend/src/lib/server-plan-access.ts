import "server-only";

import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import { createServerClient, createServiceRoleClient } from "@/lib/supabase-server";
import { canReadLeads, normalizePlanValue } from "@/lib/plan-access";
import { resolvePlanZipScope, type LeadScopeAccess } from "@/lib/plan-lead-scope";
import type { PlanZipScope } from "@/lib/plan-zip-scope";

type ServerSupabaseClient = ReturnType<typeof createServerClient>;

/**
 * Read lead tables with `leads`, never with `supabase`: the database refuses a
 * user's token there. Then cut the rows to `zipScope`.
 */
export type RestaurantMapAccessSuccess = LeadScopeAccess & {
  ok: true;
  token: string;
  /** The user's own token: their profile, saved leads and pipeline. */
  supabase: ServerSupabaseClient;
  user: User;
  /** Normalized profile tier ("admin", "pro", ...) — null when unknown. */
  tier: string | null;
};

export type RestaurantMapAccessFailure = {
  ok: false;
  response: NextResponse;
};

export type RestaurantMapAccessResult =
  | RestaurantMapAccessSuccess
  | RestaurantMapAccessFailure;

type PlanGrant = { tier: string | null; zipScope: PlanZipScope | null };

type PlanLookup = PlanGrant | "denied" | "error";

// Short TTL on purpose: a plan or team change applies within 30 s. Only
// grants are cached; errors and denials re-check on every request. A plan with
// a metro cap is not cached: the metros a user just saved must open at once.
const PLAN_GRANT_TTL_MS = 30_000;
const TOKEN_USER_TTL_MS = 15_000;
const planGrants = new Map<string, { grant: PlanGrant; at: number }>();
const planLookups = new Map<string, Promise<PlanLookup>>();
const verifiedTokenUsers = new Map<string, { user: User; expiresAt: number }>();
const inflightTokenUsers = new Map<string, Promise<User | null>>();

function jwtExpMs(token: string): number | null {
  const parts = token.split(".");

  if (parts.length !== 3) return null;

  try {
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")) as {
      exp?: unknown;
    };

    return typeof payload.exp === "number" && Number.isFinite(payload.exp)
      ? payload.exp * 1000
      : null;
  } catch {
    return null;
  }
}

/** Per-token, single-flight Auth verification cache (max 15s, never past JWT `exp`).
 *  Only verified users are cached; invalid/expired tokens always fail closed. */
async function cachedVerifiedUser(
  supabase: ServerSupabaseClient,
  token: string
): Promise<User | null> {
  const now = Date.now();
  const expMs = jwtExpMs(token);

  if (expMs !== null && expMs <= now) return null;

  const key = createHash("sha256").update(token).digest("hex");
  const hit = verifiedTokenUsers.get(key);

  if (hit && hit.expiresAt > now) return hit.user;

  const pending = inflightTokenUsers.get(key);

  if (pending) return pending;

  const req = supabase.auth
    .getUser(token)
    .then(({ data: { user }, error }) => {
      if (error || !user) {
        verifiedTokenUsers.delete(key);

        return null;
      }

      const ttlEnd = Date.now() + TOKEN_USER_TTL_MS;
      const expiresAt = expMs !== null ? Math.min(ttlEnd, expMs - 1_000) : ttlEnd;

      if (expiresAt > Date.now()) {
        if (verifiedTokenUsers.size > 5_000) verifiedTokenUsers.clear();
        verifiedTokenUsers.set(key, { user, expiresAt });
      }

      return user;
    })
    .catch(() => null)
    .finally(() => {
      inflightTokenUsers.delete(key);
    });

  inflightTokenUsers.set(key, req);

  return req;
}

async function lookupPlan(supabase: ServerSupabaseClient, user: User): Promise<PlanLookup> {
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select(
      "tier, team_id, subscription_status, subscription_cancel_at, unlimited_zipcodes, zipcodes, total_zips"
    )
    .eq("user_id", user.id)
    .maybeSingle();

  if (profileError) return "error";

  if (!(await canReadLeads(supabase, profile))) return "denied";

  return {
    tier: normalizePlanValue(profile?.tier),
    zipScope: await resolvePlanZipScope(createServiceRoleClient, profile, user.email),
  };
}

/** Per-user, single-flight plan check. Call only after the token is
 *  validated, so the user id is trusted. */
function cachedPlanLookup(supabase: ServerSupabaseClient, user: User): Promise<PlanLookup> {
  const userId = user.id;
  const cached = planGrants.get(userId);

  if (cached && Date.now() - cached.at < PLAN_GRANT_TTL_MS) return Promise.resolve(cached.grant);
  const pending = planLookups.get(userId);

  if (pending) return pending;

  const request = lookupPlan(supabase, user)
    .then((lookup) => {
      if (typeof lookup === "object" && lookup.zipScope === null) {
        if (planGrants.size > 5_000) planGrants.clear();
        planGrants.set(userId, { grant: lookup, at: Date.now() });
      } else {
        planGrants.delete(userId);
      }

      return lookup;
    })
    .finally(() => { planLookups.delete(userId); });

  planLookups.set(userId, request);

  return request;
}

export async function requireRestaurantMapAccess(
  request: Request
): Promise<RestaurantMapAccessResult> {
  const authHeader = request.headers.get("authorization");

  if (!authHeader?.startsWith("Bearer ")) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const token = authHeader.slice("Bearer ".length);
  const supabase = createServerClient(token);

  const user = await cachedVerifiedUser(supabase, token);

  if (!user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const lookup = await cachedPlanLookup(supabase, user);

  if (lookup === "error") {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Failed to verify plan access" },
        { status: 500 }
      ),
    };
  }

  if (lookup === "denied") {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "A current plan is required" },
        { status: 403 }
      ),
    };
  }

  return {
    ok: true,
    token,
    supabase,
    leads: createServiceRoleClient(),
    user,
    tier: lookup.tier,
    zipScope: lookup.zipScope,
  };
}

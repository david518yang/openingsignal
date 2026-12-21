import "server-only";

import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import {
  createServerClient,
  createServiceRoleClient,
} from "@/lib/supabase-server";
import {
  hasDirectCurrentPlanAccess,
  isNewsletterAdvocateTier,
  normalizePlanValue,
} from "@/lib/plan-access";

type ServerSupabaseClient = ReturnType<typeof createServerClient>;

export type RestaurantMapAccessSuccess = {
  ok: true;
  token: string;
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

async function hasVerifiedTeamAccess(teamId: string): Promise<boolean> {
  try {
    const serviceSupabase = createServiceRoleClient();

    const { data: team, error: teamError } = await serviceSupabase
      .from("teams")
      .select("owner_id")
      .eq("id", teamId)
      .maybeSingle();

    if (teamError || !team?.owner_id) return false;

    const { data: ownerProfile, error: ownerProfileError } =
      await serviceSupabase
        .from("profiles")
        .select("tier, subscription_status, subscription_cancel_at")
        .eq("user_id", team.owner_id)
        .maybeSingle();

    if (ownerProfileError) return false;

    return hasDirectCurrentPlanAccess(ownerProfile);
  } catch {
    return false;
  }
}

type PlanLookup = { tier: string | null } | "denied" | "error";

// Short TTL on purpose: a plan or team change applies within 30 s. Only
// grants are cached; errors and denials re-check on every request.
const PLAN_GRANT_TTL_MS = 30_000;
const TOKEN_USER_TTL_MS = 15_000;
const planGrants = new Map<string, { tier: string | null; at: number }>();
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

async function lookupPlan(supabase: ServerSupabaseClient, userId: string): Promise<PlanLookup> {
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("tier, team_id, subscription_status, subscription_cancel_at")
    .eq("user_id", userId)
    .maybeSingle();

  if (profileError) return "error";

  if (isNewsletterAdvocateTier(profile?.tier)) return "denied";

  const teamId = normalizePlanValue(profile?.team_id);

  const hasAccess =
    hasDirectCurrentPlanAccess(profile) ||
    (teamId ? await hasVerifiedTeamAccess(teamId) : false);

  return hasAccess ? { tier: normalizePlanValue(profile?.tier) } : "denied";
}

/** Per-user, single-flight profile + team check. Call only after the token is
 *  validated, so the user id is trusted. */
function cachedPlanLookup(supabase: ServerSupabaseClient, userId: string): Promise<PlanLookup> {
  const grant = planGrants.get(userId);

  if (grant && Date.now() - grant.at < PLAN_GRANT_TTL_MS) return Promise.resolve({ tier: grant.tier });
  const pending = planLookups.get(userId);

  if (pending) return pending;

  const request = lookupPlan(supabase, userId)
    .then((lookup) => {
      if (typeof lookup === "object") {
        if (planGrants.size > 5_000) planGrants.clear();
        planGrants.set(userId, { tier: lookup.tier, at: Date.now() });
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

  const lookup = await cachedPlanLookup(supabase, user.id);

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
        { error: "A current paid plan or trial is required" },
        { status: 403 }
      ),
    };
  }

  return {
    ok: true,
    token,
    supabase,
    user,
    tier: lookup.tier,
  };
}

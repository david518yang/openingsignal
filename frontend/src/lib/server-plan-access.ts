import "server-only";

import { NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import {
  createServerClient,
  createServiceRoleClient,
} from "@/lib/supabase-server";
import {
  hasDirectCurrentPlanAccess,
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

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser(token);

  if (authError || !user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("tier, team_id, subscription_status, subscription_cancel_at")
    .eq("user_id", user.id)
    .maybeSingle();

  if (profileError) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Failed to verify plan access" },
        { status: 500 }
      ),
    };
  }

  const teamId = normalizePlanValue(profile?.team_id);
  const hasAccess =
    hasDirectCurrentPlanAccess(profile) ||
    (teamId ? await hasVerifiedTeamAccess(teamId) : false);

  if (!hasAccess) {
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
    tier: normalizePlanValue(profile?.tier),
  };
}

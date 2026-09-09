import type { SupabaseClient } from "@supabase/supabase-js";
import { CrmError } from "./core";
import type { TeamContext } from "./service";
export async function authenticatedTeam(
  request: Request,
  factories: {
    user: (token: string) => SupabaseClient;
    service: () => SupabaseClient;
  },
): Promise<TeamContext | null> {
  const header = request.headers.get("authorization");
  if (!header?.startsWith("Bearer "))
    throw new CrmError("unauthorized", "Unauthorized", 401);
  const token = header.slice(7),
    userDb = factories.user(token);
  const {
    data: { user },
    error,
  } = await userDb.auth.getUser(token);
  if (error || !user) throw new CrmError("unauthorized", "Unauthorized", 401);
  const db = factories.service();
  const { data: owned, error: ownedError } = await db
    .from("teams")
    .select("id,owner_id")
    .eq("owner_id", user.id)
    .maybeSingle();
  if (ownedError)
    throw new CrmError(
      "authorization_unavailable",
      "Could not verify team access.",
      503,
    );
  if (owned) return { teamId: owned.id, userId: user.id, canManage: true };
  const { data: profile, error: profileError } = await db
    .from("profiles")
    .select("team_id")
    .eq("user_id", user.id)
    .maybeSingle();
  if (profileError)
    throw new CrmError(
      "authorization_unavailable",
      "Could not verify team access.",
      503,
    );
  if (!profile?.team_id) return null;
  const { data: team, error: teamError } = await db
    .from("teams")
    .select("id,owner_id")
    .eq("id", profile.team_id)
    .maybeSingle();
  if (teamError)
    throw new CrmError(
      "authorization_unavailable",
      "Could not verify team access.",
      503,
    );
  return team
    ? { teamId: team.id, userId: user.id, canManage: team.owner_id === user.id }
    : null;
}

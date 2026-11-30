import type { SupabaseClient } from "@supabase/supabase-js";
import { CrmError, pilotConfig, type SalesforcePilot } from "./core";
import type { TeamContext } from "./service";

export async function authenticatedTeam(
  request: Request,
  factories: {
    user: (token: string) => SupabaseClient;
    service: () => SupabaseClient;
  },
  pilot: SalesforcePilot = pilotConfig(),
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

  // Allowlist is deployment configuration, never writable profile metadata or a paid tier.
  if (!pilot.adminUserIds.includes(user.id.toLowerCase())) return null;

  if (!pilot.teamId)
    throw new CrmError(
      "pilot_not_configured",
      "Salesforce admin pilot team has not been configured.",
      503,
    );
  const db = factories.service();

  const { data: team, error: teamError } = await db
    .from("teams")
    .select("id,owner_id")
    .eq("id", pilot.teamId)
    .eq("owner_id", user.id)
    .maybeSingle();

  if (teamError)
    throw new CrmError(
      "authorization_unavailable",
      "Could not verify team access.",
      503,
    );

  if (!team || team.owner_id !== user.id)
    throw new CrmError(
      "pilot_not_configured",
      "Salesforce pilot must use a team owned by the configured admin.",
      503,
    );

  return {
    teamId: team.id,
    userId: user.id,
    canManage: true,
    pilotAdmin: true,
  };
}

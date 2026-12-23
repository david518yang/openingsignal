import "server-only";

import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { hasDirectCurrentPlanAccess, normalizePlanValue } from "@/lib/plan-access";
import {
  ownPlanZipScope,
  zipInScope,
  type PlanZipProfile,
  type PlanZipScope,
} from "@/lib/plan-zip-scope";

/** Is the owner of this team on a current Enterprise plan? An error says no. */
export async function isEnterpriseTeam(
  leads: SupabaseClient,
  teamId: string | null | undefined
): Promise<boolean> {
  if (!teamId) return false;

  const { data: team } = await leads
    .from("teams")
    .select("owner_id")
    .eq("id", teamId)
    .maybeSingle();

  if (!team?.owner_id) return false;

  const { data: owner } = await leads
    .from("profiles")
    .select("tier, subscription_status, subscription_cancel_at")
    .eq("user_id", team.owner_id)
    .maybeSingle();

  return normalizePlanValue(owner?.tier) === "team" && hasDirectCurrentPlanAccess(owner);
}

/**
 * The metros this account may read, or null for every ZIP. Call it only after
 * `canReadLeads` said yes. A member of a current Enterprise team reads every
 * lead, whatever plan of their own they still hold.
 */
export async function resolvePlanZipScope(
  createLeadClient: () => SupabaseClient,
  profile: (PlanZipProfile & { team_id?: string | null }) | null | undefined,
  email: string | null | undefined
): Promise<PlanZipScope | null> {
  const scope = ownPlanZipScope(profile, email);

  if (!scope || !profile?.team_id) return scope;

  return (await isEnterpriseTeam(createLeadClient(), profile.team_id)) ? null : scope;
}

export interface LeadScopeAccess {
  /** Service-role client: the lead tables are closed to user tokens. */
  leads: SupabaseClient;
  /** Metros of a Local or Regional plan; null = every ZIP. */
  zipScope: PlanZipScope | null;
}

const ID_CHUNK = 100;

/**
 * The ids whose lead is in the plan, in the given order. A few ids exist in both
 * lead tables, so every row found must be in the plan. Unknown ids are cut.
 * Throws when the read fails.
 */
export async function leadIdsInPlan(access: LeadScopeAccess, ids: readonly string[]): Promise<string[]> {
  const { leads, zipScope } = access;

  if (!zipScope) return [...ids];

  const inPlan = new Map<string, boolean>();

  const read = async (table: "restaurants_prod" | "retail_leads_prod", chunk: string[]) => {
    const { data, error } = await leads.from(table).select("id, zip_code").in("id", chunk);

    if (error) throw new Error("Failed to verify plan access");

    for (const row of data ?? []) {
      const id = String(row.id).toLowerCase();
      inPlan.set(id, inPlan.get(id) !== false && zipInScope(zipScope, row.zip_code));
    }
  };

  const reads: Promise<void>[] = [];

  for (let i = 0; i < ids.length; i += ID_CHUNK) {
    const chunk = ids.slice(i, i + ID_CHUNK);
    reads.push(read("restaurants_prod", chunk), read("retail_leads_prod", chunk));
  }

  await Promise.all(reads);

  return ids.filter((id) => inPlan.get(id.toLowerCase()) === true);
}

export function leadOutsidePlanResponse(): NextResponse {
  return NextResponse.json(
    { error: "This lead is outside the metros of your plan.", code: "LEAD_OUTSIDE_PLAN" },
    { status: 403, headers: { "Cache-Control": "no-store" } }
  );
}

export function zipsOutsidePlanResponse(): NextResponse {
  return NextResponse.json(
    { error: "These ZIP codes are outside the metros of your plan.", code: "ZIP_OUTSIDE_PLAN" },
    { status: 403, headers: { "Cache-Control": "no-store" } }
  );
}

/**
 * CRM exports: check every lead id in the body before the CRM service sees the
 * request. Returns the refusal, or null to go on.
 */
export async function exportOutsidePlan(
  request: Request,
  access: LeadScopeAccess
): Promise<NextResponse | null> {
  if (!access.zipScope) return null;

  const body: { leadId?: string; restaurant_id?: string } | null = await request
    .clone()
    .json()
    .catch(() => null);

  const ids = [body?.leadId, body?.restaurant_id].flatMap((id) => (id ? [String(id).trim()] : []));

  if (ids.length === 0) {
    return NextResponse.json(
      { error: "Provide a lead ID.", code: "invalid_request" },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const allowed = await leadIdsInPlan(access, ids);

    return allowed.length === ids.length ? null : leadOutsidePlanResponse();
  } catch {
    return NextResponse.json(
      { error: "Failed to verify plan access", code: "lead_unavailable" },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}

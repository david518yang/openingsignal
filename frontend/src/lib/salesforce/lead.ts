import type { requireRestaurantMapAccess } from "@/lib/server-plan-access";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { TeamContext } from "./service";
import { CrmError } from "./core";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Lightweight existence/eligibility check for status endpoints that do not
 *  need the full lead JSON (`lead_analysis_json`, `people`, `emails`). */
export async function verifyCanonicalLeadExists(
  request: Request,
  id: string,
  requireAccess: (
    request: Request,
  ) => Promise<
    { ok: true; supabase: SupabaseClient } | { ok: false; response: Response }
  >,
): Promise<{ ok: true } | { ok: false; response: Response }> {
  if (!UUID.test(id)) throw new CrmError("not_found", "Lead not found.", 404);
  const access = await requireAccess(request);

  if (!access.ok) return { ok: false, response: access.response };

  const { data, error } = await access.supabase
    .from("restaurants_prod")
    .select("id")
    .eq("id", id)
    .eq("display_eligible", true)
    .maybeSingle();

  if (error)
    throw new CrmError("lead_unavailable", "Could not load this lead.", 503);

  if (!data) throw new CrmError("not_found", "Lead not found.", 404);

  return { ok: true };
}

export async function canonicalLead(
  request: Request,
  id: string,
  requireAccess: (
    request: Request,
  ) => Promise<
    { ok: true; supabase: SupabaseClient } | { ok: false; response: Response }
  >,
  includeWebPresence = false,
) {
  if (!UUID.test(id)) throw new CrmError("not_found", "Lead not found.", 404);
  const access = await requireAccess(request);

  if (!access.ok) return { response: access.response };

  const { data, error } = await access.supabase
    .from("restaurants_prod")
    .select(
      "id,restaurant_name,business_entity_name,address,city,state,zip_code,operational_status,people,phone_numbers,emails,lead_analysis_json,instagram_handle,instagram_url",
    )
    .eq("id", id)
    .eq("display_eligible", true)
    .maybeSingle();

  if (error)
    throw new CrmError("lead_unavailable", "Could not load this lead.", 503);

  if (!data) throw new CrmError("not_found", "Lead not found.", 404);

  if (includeWebPresence) {
    const { data: evidence, error: evidenceError } = await access.supabase
      .from("restaurant_evidence_prod")
      .select("id,restaurant_id,source,raw_data,collected_at")
      .eq("restaurant_id", id)
      .is("raw_data->>revoked_at", null)
      .order("collected_at", { ascending: false, nullsFirst: false })
      .limit(1000);

    if (evidenceError || (evidence?.length ?? 0) >= 1000)
      throw new CrmError("lead_unavailable", "Could not load this lead's contact details.", 503);
    const { mergeEvidenceRows } = await import("@/lib/restaurant-evidence-server");

    return { lead: { ...data, evidence: mergeEvidenceRows(evidence || []) } };
  }

  return { lead: data };
}

/** Pilot admins bypass billing only; queries still run under their verified user JWT. */
export function leadAccessForContext(
  context: TeamContext,
  createUserClient: (token: string) => SupabaseClient,
  requireMapAccess: typeof requireRestaurantMapAccess,
) {
  return async (request: Request) => {
    if (!context.pilotAdmin || !context.canManage)
      return requireMapAccess(request);
    const header = request.headers.get("authorization");

    if (!header?.startsWith("Bearer "))
      throw new CrmError("unauthorized", "Unauthorized", 401);

    return { ok: true as const, supabase: createUserClient(header.slice(7)) };
  };
}

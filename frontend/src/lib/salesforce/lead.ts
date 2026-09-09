import type { requireRestaurantMapAccess } from "@/lib/server-plan-access";
import { resolvedWebsiteUrl } from "@/lib/web-presence-resolved";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { TeamContext } from "./service";
import { CrmError } from "./core";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function canonicalLead(
  request: Request,
  id: string,
  requireAccess: (
    request: Request,
  ) => Promise<
    { ok: true; supabase: SupabaseClient } | { ok: false; response: Response }
  >,
) {
  if (!UUID.test(id)) throw new CrmError("not_found", "Lead not found.", 404);
  const access = await requireAccess(request);
  if (!access.ok) return { response: access.response };
  const { data, error } = await access.supabase
    .from("restaurants_prod")
    .select(
      "id,restaurant_name,address,city,state,zip_code,phone_numbers,operational_status,lead_analysis_json,opening_estimate_json",
    )
    .eq("id", id)
    .eq("display_eligible", true)
    .maybeSingle();
  if (error)
    throw new CrmError("lead_unavailable", "Could not load this lead.", 503);
  if (!data) throw new CrmError("not_found", "Lead not found.", 404);
  const { data: evidence, error: evidenceError } = await access.supabase
    .from("restaurant_evidence_prod")
    .select("raw_data")
    .eq("restaurant_id", id)
    .eq("source", "web_presence")
    .is("raw_data->>revoked_at", null)
    .order("collected_at", { ascending: false })
    .limit(1);
  const website = evidenceError
    ? undefined
    : resolvedWebsiteUrl(evidence?.[0]?.raw_data || {}) || undefined;
  return { lead: data, website };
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

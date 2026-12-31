import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Resolve a lead id that was merged away to the lead that absorbed it.
 *
 * Newsletter emails link to `/restaurantmap?id=<lead id>`. When duplicate
 * cleanup later suppresses that row in favour of a sibling, the old link
 * opened nothing even though the venue was live under the sibling's id
 * (2026-09-29: 30 emailed ids). This follows the pointer to the survivor,
 * hop by hop, from what the backend records for prod:
 *
 *   - `restaurants_prod.tags` entry `duplicate_of:<id>`
 *   - `restaurants_prod.display_eligible_reason`
 *     `duplicate_suppressed:merged_into:<id>`
 *   - `killed_leads_registry.kill_reason` `duplicate_merged_into:<id>` (merge
 *     job) or `duplicate_of_<id>` (lead_ops), the only record left once the
 *     prod row is gone.
 *
 * It never reads the staging table `restaurants`: a customer route reads prod
 * only. An old merge whose only pointer is a staging tag therefore resolves to
 * nothing, and the route answers 410 or 404.
 *
 * Returns only an id. The caller hydrates it through the viewer's own access
 * path, so this never exposes a hidden lead.
 */
const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const DUPLICATE_OF = new RegExp(`^duplicate_of:(${UUID})$`, "i");
const MERGED_INTO = new RegExp(`(?:merged_into|duplicate_merged_into):(${UUID})`, "i");
const REGISTRY_SURVIVOR = new RegExp(`^duplicate_(?:merged_into:|of[_:])(${UUID})`, "i");
const MAX_HOPS = 4;

type LeadPointerRow = {
  tags?: unknown;
  display_eligible?: unknown;
  display_eligible_reason?: unknown;
};

export function survivorFromLeadRow(row: LeadPointerRow | null | undefined): string | null {
  if (!row) return null;

  if (Array.isArray(row.tags)) {
    for (const tag of row.tags) {
      const match = typeof tag === "string" ? DUPLICATE_OF.exec(tag.trim()) : null;

      if (match) return match[1].toLowerCase();
    }
  }

  if (typeof row.display_eligible_reason === "string") {
    const match = MERGED_INTO.exec(row.display_eligible_reason);

    if (match) return match[1].toLowerCase();
  }

  return null;
}

export function survivorFromRegistryReason(reason: unknown): string | null {
  if (typeof reason !== "string") return null;
  const match = REGISTRY_SURVIVOR.exec(reason);

  return match ? match[1].toLowerCase() : null;
}

async function nextHop(supabase: SupabaseClient, id: string): Promise<string | null> {
  const { data: prod } = await supabase
    .from("restaurants_prod")
    .select("tags,display_eligible,display_eligible_reason")
    .eq("id", id)
    .maybeSingle();

  // SAFETY: the row holds exactly the columns selected above.
  const row = prod as LeadPointerRow | null;
  const fromProd = survivorFromLeadRow(row);

  if (fromProd) return fromProd;

  // A lead that is live in prod is itself the survivor. An old registry entry
  // must not move the link away from it.
  if (row?.display_eligible === true) return null;

  const { data: registry } = await supabase
    .from("killed_leads_registry")
    .select("kill_reason")
    .eq("restaurant_id", id)
    .like("kill_reason", "duplicate_%")
    .order("killed_at", { ascending: false })
    .limit(5);

  for (const entry of registry ?? []) {
    const survivor = survivorFromRegistryReason(entry.kill_reason);

    if (survivor) return survivor;
  }

  return null;
}

/** The surviving lead id for `id`, or null when `id` was never merged away. */
export async function resolveMergedLeadId(
  supabase: SupabaseClient,
  id: string
): Promise<string | null> {
  if (!new RegExp(`^${UUID}$`, "i").test(id)) return null;
  const seen = new Set([id.toLowerCase()]);
  let current = id.toLowerCase();

  for (let hop = 0; hop < MAX_HOPS; hop += 1) {
    const next = await nextHop(supabase, current);

    if (!next || seen.has(next)) break;
    seen.add(next);
    current = next;
  }

  return current === id.toLowerCase() ? null : current;
}

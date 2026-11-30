import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Resolve a lead id that was merged away to the lead that absorbed it.
 *
 * Newsletter emails link to `/restaurantmap?id=<lead id>`. When duplicate
 * cleanup later suppresses that row in favour of a sibling, the old link
 * opened nothing even though the venue was live under the sibling's id
 * (2026-09-29: 30 emailed ids). The backend merge records the survivor in
 * three places; this follows whichever is present, hop by hop:
 *
 *   - `tags` entry `duplicate_of:<id>` (both lead tables)
 *   - `display_eligible_reason` `duplicate_suppressed:merged_into:<id>` (prod)
 *   - `killed_leads_registry.kill_reason` `duplicate_merged_into:<id>` —
 *     the only record left once a row has been removed from both tables.
 *
 * Returns only an id. The caller hydrates it through the viewer's own access
 * path, so this never exposes a hidden lead.
 */
const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const DUPLICATE_OF = new RegExp(`^duplicate_of:(${UUID})$`, "i");
const MERGED_INTO = new RegExp(`(?:merged_into|duplicate_merged_into):(${UUID})`, "i");
const MAX_HOPS = 4;

type LeadPointerRow = {
  tags?: unknown;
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
  if (typeof reason !== "string" || !reason.startsWith("duplicate_merged_into:")) return null;
  const match = MERGED_INTO.exec(reason);

  return match ? match[1].toLowerCase() : null;
}

async function nextHop(supabase: SupabaseClient, id: string): Promise<string | null> {
  const { data: prod } = await supabase
    .from("restaurants_prod")
    .select("tags,display_eligible_reason")
    .eq("id", id)
    .maybeSingle();

  const fromProd = survivorFromLeadRow(prod as LeadPointerRow | null);

  if (fromProd) return fromProd;

  const { data: staging } = await supabase
    .from("restaurants")
    .select("tags")
    .eq("id", id)
    .maybeSingle();

  const fromStaging = survivorFromLeadRow(staging as LeadPointerRow | null);

  if (fromStaging) return fromStaging;

  if (prod || staging) return null;

  const { data: registry } = await supabase
    .from("killed_leads_registry")
    .select("kill_reason")
    .eq("restaurant_id", id)
    .like("kill_reason", "duplicate_merged_into:%")
    .order("killed_at", { ascending: false })
    .limit(1);

  return survivorFromRegistryReason(registry?.[0]?.kill_reason);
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

import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Paid seats in use. All seats are for members; the owner takes none.
 * `join_team` in the database counts the same way under a lock; this count is
 * for display and early answers. Pass the service-role client: row security
 * shows a user only their own profile.
 */
export async function countSeatsUsed(
  serviceClient: SupabaseClient,
  team: { id: string; owner_id: string }
): Promise<number> {
  const { count, error } = await serviceClient
    .from("profiles")
    .select("user_id", { count: "exact", head: true })
    .eq("team_id", team.id)
    .neq("user_id", team.owner_id);

  if (error) throw new Error(`Failed to count team seats: ${error.message}`);

  return count ?? 0;
}

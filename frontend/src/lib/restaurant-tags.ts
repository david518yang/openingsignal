/**
 * Tag visibility helper — strips internal pipeline/process tags so only
 * informative concept / signal tags reach the client.
 *
 * Internal tags (hidden):
 *   - sys_* / sync:* — backend agent state
 *   - pipeline:* — discovery source (rendered by LeadSourceCard instead)
 *   - resolver_* / audit_* / queue_lane_* / enriched_via_* — agent process
 *   - name_resolved_via_* / address_corrected_* / lead_brand_per_* — process
 *   - user_verified_genuine, user_reviewed_*, manually_recovered_*,
 *     researcher_verified_*, restored_from_*, do_not_* — provenance/locks
 *   - gemini_audit_*, prod_was_source_of_truth, synced_back_from_prod_*
 *   - permit_shell, placeholder_pending_operator_resolution
 *   - instagram_handle_confirmed, instagram_url_resolved
 *
 * Informative tags (kept): casual, italian, coffee, alcohol-pending,
 * chain_expansion, press_coverage_whatnow, closed_predecessor_strong_signal,
 * yelp_predecessor_closed_at_address, popup_active, food_truck_active, etc.
 */

const INTERNAL_PREFIXES: readonly string[] = [
  "sys_",
  "sync:",
  "pipeline:",
  "resolver_",
  "audit_",
  "queue_lane_",
  "enriched_via_",
  "name_resolved_via_",
  "address_corrected",
  "lead_brand_per_",
  "user_reviewed_",
  "manually_recovered_",
  "researcher_verified_",
  "restored_from_",
  "do_not_",
  "gemini_audit_",
  "synced_back_from_",
  "rescued_by_",
  "rescued_user_overlay_",
  "audit_override_",
];

const INTERNAL_EXACT: ReadonlySet<string> = new Set([
  "user_verified_genuine",
  "user_verified_analysis_do_not_reanalyze",
  "prod_was_source_of_truth",
  "permit_shell",
  "placeholder_pending_operator_resolution",
  "placeholder_name_awaiting_operator",
  "instagram_handle_confirmed",
  "instagram_url_resolved",
  "address_corrected",
  "manual_audit",
  "manual_restore",
  "manual_review",
]);

export function isInternalTag(tag: string): boolean {
  if (!tag) return true;
  if (INTERNAL_EXACT.has(tag)) return true;
  for (const p of INTERNAL_PREFIXES) {
    if (tag.startsWith(p)) return true;
  }
  return false;
}

export function filterPublicTags(tags: unknown): string[] {
  if (!Array.isArray(tags)) return [];
  return tags
    .filter((t): t is string => typeof t === "string")
    .filter((t) => !isInternalTag(t));
}

/**
 * Pull the discovery-pipeline source from the raw tags. This is one of the
 * `pipeline:*` tags, surfaced as a top-level field on the API payload so
 * the LeadSourceCard can render it without scanning the (filtered) public
 * tag list.
 */
export function deriveLeadSource(tags: unknown): string | null {
  if (!Array.isArray(tags)) return null;
  for (const t of tags) {
    if (typeof t === "string" && t.startsWith("pipeline:")) {
      return t.slice("pipeline:".length);
    }
  }
  return null;
}

/**
 * True iff the lead has a press-coverage tag the LeadSourceCard should
 * render as a separate chip (e.g., "WhatNow coverage").
 */
export function deriveLeadPressTag(tags: unknown): string | null {
  if (!Array.isArray(tags)) return null;
  for (const t of tags) {
    if (typeof t !== "string") continue;
    if (t === "press_coverage_whatnow") return "press_coverage_whatnow";
    if (t.startsWith("name_resolved_via_press")) return "name_resolved_via_press";
    if (t.startsWith("name_resolved_via_instagram")) return "name_resolved_via_instagram";
  }
  return null;
}

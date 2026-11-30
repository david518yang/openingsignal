// Filter internal/audit tag patterns from frontend display.
// These tags are load-bearing for backend logic (hard-locks, sync provenance,
// audit history, agent verdicts) but they shouldn't appear as user-facing
// pills. See feedback_frontend_tag_filter_2026_05_05 in the backend memory.
//
// DO NOT strip these tags from the DB — they're protective. Filter at the
// read boundary only.

const INTERNAL_TAG_PREFIXES = [
  "web_gate:",
  "web_gate_tenure:",
  "audit_",
  "user_reviewed_",
  "sync:",
  "pipeline:",
  "analysis:",
  "enriched_via_",
  "protective_tag_removed:",
  "admission:",
  "fbn_reason:",
  "rescue_reason:",
  "do_not_relist",
  "dead_tag_",
  "tag_removal",
  "sb_county_",
  "status:auto_promoted_",
  "status_evidence_",
  "needs_human_review_",
  "yelp_slug_address_mismatch",
  "mismatch_",
  "DEAD:",
  "non_restaurant_entity",
  "freshness_audit_run",
];

const INTERNAL_TAG_EXACT = new Set<string>([
  "sys_hard_lock",
  "manual_synthesis_v1",
  "address_corrected",
  "user_verified_genuine",
]);

export function isInternalTag(tag: string): boolean {
  if (!tag) return true;

  if (INTERNAL_TAG_EXACT.has(tag)) return true;

  for (const p of INTERNAL_TAG_PREFIXES) {
    if (tag.startsWith(p)) return true;
  }

  return false;
}

/** Filter an array of tags to user-facing only (cuisine, status, etc.). */
export function userFacingTags(tags: unknown): string[] {
  if (!Array.isArray(tags)) return [];

  return tags.filter(
    (t): t is string => typeof t === "string" && t.length > 0 && !isInternalTag(t),
  );
}

import { isCategoryTag } from "@/lib/lead-category-filters";

/**
 * Tags that may reach the browser: the ones the list filters read (concept,
 * cuisine, scale, service type), the retail markers and an opening notice.
 *
 * This is an allow-list. The backend also writes tags about its own work
 * (edits, reviews, locks, batches, sources) and invents new ones every week,
 * so a list of tags to hide is always out of date.
 */
const PUBLIC_TAGS: ReadonlySet<string> = new Set([
  "vertical:retail",
  "hybrid_retail",
  "grand opening",
  "soft opening",
  "now open",
  // The home-based labels, and the city line that replaces the street (home-based-lead.ts).
  "home_based",
  "mobile_food",
  "home_concept_proven",
]);

export function filterPublicTags(tags: unknown): string[] {
  if (!Array.isArray(tags)) return [];

  return tags.filter(
    (tag): tag is string => typeof tag === "string" && (PUBLIC_TAGS.has(tag.trim().toLowerCase()) || isCategoryTag(tag))
  );
}

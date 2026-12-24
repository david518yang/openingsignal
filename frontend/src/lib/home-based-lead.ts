import type { Restaurant } from "@/lib/api";

/**
 * A home business or a mobile food business whose concept is proven.
 *
 * The backend writes `home_concept_proven` plus one or both labels
 * (`scripts/lib/home_based_leads.py`) and replaces the street with the city
 * before the row reaches prod. This is the second guard: a card for such a
 * lead never prints, copies or maps a street, even if a row still holds one.
 */
export type HomeLead = {
  /** "Home-based", "Mobile food", or both. */
  labels: string[];
  /** "Austin, TX 78704": the only place a card may show. */
  locationLine: string;
};

const PROVEN_TAG = "home_concept_proven";

const LABEL_BY_TAG: ReadonlyArray<readonly [tag: string, label: string]> = [
  ["home_based", "Home-based"],
  ["mobile_food", "Mobile food"],
];

export function homeLead(
  restaurant: Pick<Restaurant, "tags" | "city" | "state" | "zip_code">
): HomeLead | null {
  const tags = new Set(restaurant.tags?.map((tag) => tag.trim().toLowerCase()));

  if (!tags.has(PROVEN_TAG)) return null;

  const labels = LABEL_BY_TAG.flatMap(([tag, label]) => (tags.has(tag) ? [label] : []));

  if (labels.length === 0) return null;

  const cityLine = [restaurant.city, restaurant.state].filter(Boolean).join(", ");
  const locationLine = [cityLine, restaurant.zip_code].filter(Boolean).join(" ");

  return { labels, locationLine: locationLine || "City not listed" };
}

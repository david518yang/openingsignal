export type CategoryOption = {
  value: string;
  label: string;
};

export const TYPE_FILTER_OPTIONS: CategoryOption[] = [
  { value: "restaurant", label: "Restaurant" },
  { value: "cafe", label: "Cafe" },
  { value: "bar", label: "Bar" },
  { value: "bakery", label: "Bakery" },
  { value: "food_truck", label: "Food truck" },
  { value: "brewery", label: "Brewery" },
  { value: "winery", label: "Winery" },
  { value: "dessert", label: "Dessert" },
];

export const CUISINE_FILTER_OPTIONS: CategoryOption[] = [
  { value: "coffee", label: "Coffee" },
  { value: "mexican", label: "Mexican" },
  { value: "japanese", label: "Japanese" },
  { value: "italian", label: "Italian" },
  { value: "pizza", label: "Pizza" },
  { value: "sushi", label: "Sushi" },
  { value: "american", label: "American" },
  { value: "seafood", label: "Seafood" },
  { value: "bbq", label: "BBQ" },
  { value: "burger", label: "Burger" },
  { value: "korean", label: "Korean" },
  { value: "chinese", label: "Chinese" },
  { value: "vietnamese", label: "Vietnamese" },
  { value: "thai", label: "Thai" },
  { value: "indian", label: "Indian" },
  { value: "mediterranean", label: "Mediterranean" },
  { value: "french", label: "French" },
];

const TYPE_VALUES = new Set(TYPE_FILTER_OPTIONS.map((option) => option.value));
const CUISINE_VALUES = new Set(CUISINE_FILTER_OPTIONS.map((option) => option.value));

export function sanitizeConceptTypes(values: unknown): string[] {
  if (!Array.isArray(values)) return [];
  return values
    .map((value) => String(value).trim().toLowerCase())
    .filter((value) => TYPE_VALUES.has(value));
}

export function sanitizeCuisines(values: unknown): string[] {
  if (!Array.isArray(values)) return [];
  return values
    .map((value) => String(value).trim().toLowerCase().replace(/^cuisine:/, ""))
    .filter((value) => CUISINE_VALUES.has(value));
}

export function cuisineTagValues(cuisines: string[]): string[] {
  return sanitizeCuisines(cuisines).map((value) => `cuisine:${value}`);
}

export function toggleCategoryValue(selected: string[], value: string): string[] {
  return selected.includes(value)
    ? selected.filter((item) => item !== value)
    : [...selected, value];
}

export function applyCategoryFilters<
  T extends {
    in: (column: string, values: string[]) => T;
    overlaps: (column: string, values: string[]) => T;
  },
>(query: T, conceptType: string[], cuisine: string[]): T {
  const types = sanitizeConceptTypes(conceptType);
  const tags = cuisineTagValues(cuisine);
  let next = query;
  if (types.length) next = next.in("restaurant_type", types);
  if (tags.length) next = next.overlaps("tags", tags);
  return next;
}

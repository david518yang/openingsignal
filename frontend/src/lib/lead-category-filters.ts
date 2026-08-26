export type CategoryOption = {
  value: string;
  label: string;
  emoji: string;
};

export const TYPE_FILTER_OPTIONS: CategoryOption[] = [
  { value: "restaurant", label: "Restaurant", emoji: "🍽️" },
  { value: "cafe", label: "Cafe", emoji: "☕" },
  { value: "bar", label: "Bar", emoji: "🍸" },
  { value: "bakery", label: "Bakery", emoji: "🥐" },
  { value: "dessert", label: "Dessert", emoji: "🍰" },
  { value: "food_truck", label: "Food truck", emoji: "🚚" },
  { value: "food_market", label: "Market", emoji: "🛒" },
  { value: "ice_cream", label: "Ice cream", emoji: "🍦" },
  { value: "deli", label: "Deli", emoji: "🥪" },
  { value: "beverage", label: "Beverage", emoji: "🧋" },
  { value: "catering", label: "Catering", emoji: "🥡" },
  { value: "brewery", label: "Brewery", emoji: "🍺" },
  { value: "prepared_food", label: "Prepared", emoji: "🥗" },
  { value: "ghost_kitchen", label: "Ghost kitchen", emoji: "👻" },
  { value: "butcher", label: "Butcher", emoji: "🥩" },
  { value: "winery", label: "Winery", emoji: "🍷" },
];

export const CUISINE_FILTER_OPTIONS: CategoryOption[] = [
  { value: "coffee", label: "Coffee", emoji: "☕" },
  { value: "mexican", label: "Mexican", emoji: "🌮" },
  { value: "japanese", label: "Japanese", emoji: "🍱" },
  { value: "italian", label: "Italian", emoji: "🍝" },
  { value: "pizza", label: "Pizza", emoji: "🍕" },
  { value: "sushi", label: "Sushi", emoji: "🍣" },
  { value: "american", label: "American", emoji: "🍔" },
  { value: "seafood", label: "Seafood", emoji: "🦐" },
  { value: "bbq", label: "BBQ", emoji: "🍖" },
  { value: "burger", label: "Burger", emoji: "🍔" },
  { value: "korean", label: "Korean", emoji: "🥘" },
  { value: "chinese", label: "Chinese", emoji: "🥟" },
  { value: "vietnamese", label: "Vietnamese", emoji: "🍜" },
  { value: "thai", label: "Thai", emoji: "🌶️" },
  { value: "indian", label: "Indian", emoji: "🍛" },
  { value: "mediterranean", label: "Mediterranean", emoji: "🫒" },
  { value: "french", label: "French", emoji: "🥖" },
  { value: "tea", label: "Tea", emoji: "🧋" },
  { value: "juice", label: "Juice", emoji: "🧃" },
  { value: "fusion", label: "Fusion", emoji: "✨" },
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

export function matchesCategoryFilters(
  restaurant: {
    restaurant_type?: string | null;
    tags?: string[] | null;
  },
  conceptType: string[],
  cuisine: string[],
): boolean {
  const types = sanitizeConceptTypes(conceptType);
  if (types.length) {
    const current = String(restaurant.restaurant_type || "").trim().toLowerCase();
    if (!types.includes(current)) return false;
  }

  const wanted = cuisineTagValues(cuisine);
  if (wanted.length) {
    const tags = Array.isArray(restaurant.tags) ? restaurant.tags : [];
    const hasCuisine = wanted.some(
      (tag) => tags.includes(tag) || tags.includes(tag.slice("cuisine:".length))
    );
    if (!hasCuisine) return false;
  }

  return true;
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

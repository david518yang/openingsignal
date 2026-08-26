export type CategoryOption = {
  value: string;
  label: string;
  emoji: string;
  hint?: string;
};

export const TYPE_FILTER_OPTIONS: CategoryOption[] = [
  {
    value: "restaurant_foodservice",
    label: "Restaurant / Foodservice",
    emoji: "🍽️",
    hint: "Restaurants, trucks, markets, catering. Cafes are their own pill.",
  },
  {
    value: "cafe",
    label: "Cafe",
    emoji: "☕",
    hint: "Cafes and coffee, tea, or juice shops",
  },
  {
    value: "bar_nightlife",
    label: "Bar / Nightlife",
    emoji: "🍸",
    hint: "Bars and wine bars",
  },
  {
    value: "brewery_taproom",
    label: "Brewery / Taproom",
    emoji: "🍺",
  },
  {
    value: "winery_tasting",
    label: "Winery / Tasting Room",
    emoji: "🍷",
  },
  {
    value: "retail",
    label: "Retail",
    emoji: "🛍️",
    hint: "Only leads tagged vertical:retail on this list",
  },
];

export const CUISINE_FILTER_OPTIONS: CategoryOption[] = [
  { value: "mexican", label: "Mexican", emoji: "🌮" },
  {
    value: "japanese",
    label: "Japanese",
    emoji: "🍱",
    hint: "Includes sushi and ramen when those tags are present",
  },
  {
    value: "italian",
    label: "Italian",
    emoji: "🍝",
    hint: "Includes pizza when tagged",
  },
  { value: "korean", label: "Korean", emoji: "🥘" },
  { value: "chinese", label: "Chinese", emoji: "🥟" },
  { value: "vietnamese", label: "Vietnamese", emoji: "🍜" },
  { value: "thai", label: "Thai", emoji: "🌶️" },
  {
    value: "indian",
    label: "Indian",
    emoji: "🍛",
    hint: "Only Indian-tagged leads. Pakistani, Bangladeshi, and Nepalese were not tagged.",
  },
  { value: "french", label: "French", emoji: "🥖" },
  {
    value: "mediterranean",
    label: "Mediterranean",
    emoji: "🫒",
    hint: "Mediterranean and Persian tags. Greek is its own pill.",
  },
  { value: "greek", label: "Greek", emoji: "🇬🇷" },
  {
    value: "american",
    label: "American",
    emoji: "🍔",
    hint: "Burgers, BBQ, diners, Cajun, soul food. Not Hawaiian.",
  },
  {
    value: "seafood",
    label: "Seafood",
    emoji: "🦐",
    hint: "Menu style, not a culture",
  },
  { value: "caribbean", label: "Caribbean", emoji: "🇯🇲" },
  {
    value: "latin_american",
    label: "Latin American",
    emoji: "🌎",
    hint: "Only Salvadoran and Peruvian tags we already have. Not Mexican.",
  },
  { value: "filipino", label: "Filipino", emoji: "🇵🇭" },
  { value: "hawaiian", label: "Hawaiian", emoji: "🌺" },
];

const TYPE_RESTAURANT_TYPES: Record<string, string[]> = {
  restaurant_foodservice: [
    "restaurant",
    "bakery",
    "food_truck",
    "dessert",
    "food_market",
    "ice_cream",
    "deli",
    "catering",
    "prepared_food",
    "ghost_kitchen",
    "butcher",
  ],
  cafe: ["cafe", "beverage"],
  bar_nightlife: ["bar"],
  brewery_taproom: ["brewery"],
  winery_tasting: ["winery"],
  retail: [],
};

const TYPE_TAGS: Record<string, string[]> = {
  restaurant_foodservice: [],
  cafe: ["cuisine:coffee", "cuisine:tea", "cuisine:juice"],
  bar_nightlife: ["concept:wine_bar"],
  brewery_taproom: [],
  winery_tasting: ["concept:tasting_room"],
  retail: ["vertical:retail"],
};

const CUISINE_TAGS: Record<string, string[]> = {
  mexican: ["cuisine:mexican"],
  japanese: ["cuisine:japanese", "cuisine:sushi", "cuisine:ramen"],
  italian: ["cuisine:italian", "cuisine:pizza"],
  korean: ["cuisine:korean"],
  chinese: ["cuisine:chinese"],
  vietnamese: ["cuisine:vietnamese"],
  thai: ["cuisine:thai"],
  indian: ["cuisine:indian"],
  french: ["cuisine:french"],
  mediterranean: ["cuisine:mediterranean", "cuisine:persian"],
  greek: ["cuisine:greek"],
  american: [
    "cuisine:american",
    "cuisine:burger",
    "cuisine:bbq",
    "cuisine:soul-food",
    "cuisine:cajun",
  ],
  seafood: ["cuisine:seafood"],
  caribbean: ["cuisine:caribbean"],
  latin_american: ["cuisine:salvadoran", "cuisine:peruvian"],
  filipino: ["cuisine:filipino"],
  hawaiian: ["cuisine:hawaiian"],
};

const CUISINE_RESTAURANT_TYPES: Record<string, string[]> = {};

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
  return sanitizeCuisines(cuisines).flatMap((value) => CUISINE_TAGS[value] ?? []);
}

export function conceptTypeValues(conceptType: string[]): string[] {
  return sanitizeConceptTypes(conceptType).flatMap(
    (value) => TYPE_RESTAURANT_TYPES[value] ?? []
  );
}

export function conceptTypeTags(conceptType: string[]): string[] {
  return sanitizeConceptTypes(conceptType).flatMap(
    (value) => TYPE_TAGS[value] ?? []
  );
}

export function toggleCategoryValue(selected: string[], value: string): string[] {
  return selected.includes(value)
    ? selected.filter((item) => item !== value)
    : [...selected, value];
}

function hasAnyTag(tags: string[], wanted: string[]): boolean {
  if (!wanted.length) return false;
  const set = new Set(tags);
  return wanted.some((tag) => set.has(tag) || set.has(tag.replace(/^cuisine:/, "")));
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
  const tags = Array.isArray(restaurant.tags) ? restaurant.tags : [];
  const currentType = String(restaurant.restaurant_type || "").trim().toLowerCase();

  if (types.length) {
    const typeTokens = new Set(conceptTypeValues(types));
    const extraTags = conceptTypeTags(types);
    const matchesType = typeTokens.has(currentType) || hasAnyTag(tags, extraTags);
    if (!matchesType) return false;
  }

  const wantedCuisine = sanitizeCuisines(cuisine);
  if (wantedCuisine.length) {
    const cuisineTags = cuisineTagValues(wantedCuisine);
    const cuisineTypes = wantedCuisine.flatMap(
      (value) => CUISINE_RESTAURANT_TYPES[value] ?? []
    );
    const matchesCuisine =
      hasAnyTag(tags, cuisineTags) || cuisineTypes.includes(currentType);
    if (!matchesCuisine) return false;
  }

  return true;
}

export function applyCategoryFilters<
  T extends {
    in: (column: string, values: string[]) => T;
    overlaps: (column: string, values: string[]) => T;
  },
>(query: T, conceptType: string[], cuisine: string[]): T {
  const typeTokens = conceptTypeValues(conceptType);
  const typeTags = conceptTypeTags(conceptType);
  const cuisineTags = cuisineTagValues(cuisine);

  let next = query;
  if (typeTokens.length) next = next.in("restaurant_type", typeTokens);
  else if (typeTags.length) next = next.overlaps("tags", typeTags);
  if (cuisineTags.length) next = next.overlaps("tags", cuisineTags);
  return next;
}

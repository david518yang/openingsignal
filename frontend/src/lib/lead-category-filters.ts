export type CategoryOption = {
  value: string;
  label: string;
  emoji: string;
  hint?: string;
};

export const TYPE_FILTER_OPTIONS: CategoryOption[] = [
  {
    value: "restaurant",
    label: "Restaurant",
    emoji: "🍽️",
    hint: "All restaurants, including high-confidence QSR and FSR",
  },
  {
    value: "qsr",
    label: "Quick Service Restaurant",
    emoji: "🍔",
    hint: "Only when analysis or type says limited-service, fast-casual, or fast-food",
  },
  {
    value: "fsr",
    label: "Full Service Restaurant",
    emoji: "🍴",
    hint: "Only when analysis or type says full-service, fine dining, or casual dining",
  },
  {
    value: "cafe",
    label: "Cafe",
    emoji: "☕",
    hint: "Coffee, tea, juice, bakery, dessert and ice cream shops",
  },
  { value: "bar", label: "Bar", emoji: "🍸" },
  { value: "club", label: "Club", emoji: "🪩" },
  { value: "wine_bar", label: "Wine Bar", emoji: "🍷" },
  { value: "brewery", label: "Brewery", emoji: "🍺" },
  { value: "food_truck", label: "Food Truck/Cart", emoji: "🚚" },
  { value: "catering", label: "Catering", emoji: "🥡" },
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
    hint: "Indian, Pakistani, Nepalese, and Bangladeshi tags.",
  },
  { value: "french", label: "French", emoji: "🥖" },
  {
    value: "mediterranean",
    label: "Mediterranean",
    emoji: "🫒",
    hint: "Mediterranean, Persian, Middle Eastern, Lebanese, and Turkish tags. Greek is its own pill.",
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
    hint: "Salvadoran, Peruvian, Brazilian, Colombian, and Venezuelan tags. Not Mexican.",
  },
  { value: "filipino", label: "Filipino", emoji: "🇵🇭" },
  { value: "hawaiian", label: "Hawaiian", emoji: "🌺" },
  {
    value: "asian",
    label: "Other Asian",
    emoji: "🥢",
    hint: "Pan-Asian, Asian fusion, Malaysian, Indonesian, and other South-East Asian tags.",
  },
  { value: "african", label: "African", emoji: "🌍", hint: "Ethiopian, Nigerian, and other African tags." },
];

/**
 * Operator pills read the scale axis the analyzer writes: `scale:*` tags,
 * `lead_analysis_json.operator_profile` (deterministic tells: brand registry,
 * sibling sites, an ordinal in the entity name), and `scale_scope` as the
 * fallback. Chains are the national/regional brands; local expansion is an
 * independent operator opening another door.
 */
export const OPERATOR_FILTER_OPTIONS: CategoryOption[] = [
  { value: "independent", label: "Independent", emoji: "🏠", hint: "Single-operator concept with no other locations found." },
  {
    value: "local_expansion",
    label: "Local expansion",
    emoji: "📍",
    hint: "An independent or small group opening another location — second door, small multi-unit.",
  },
  { value: "chain", label: "Chain", emoji: "🏢", hint: "National or regional brand." },
  { value: "franchise", label: "Franchise", emoji: "🔑", hint: "Franchisee-operated location of a brand." },
];

const TYPE_RESTAURANT_TYPES: Record<string, string[]> = {
  restaurant: [
    "restaurant",
    "limited_service",
    "limited-service eating places",
    "fast casual",
    "fast_casual",
    "full_service",
    "full_service_restaurant",
    "full-service restaurants",
    "casual dining",
    "upscale casual",
  ],
  qsr: [
    "limited_service",
    "limited-service eating places",
    "fast casual",
    "fast_casual",
  ],
  fsr: [
    "full_service",
    "full_service_restaurant",
    "full-service restaurants",
    "casual dining",
    "upscale casual",
  ],
  cafe: ["cafe", "beverage", "cafes", "snack_beverage"],
  bar: ["bar"],
  club: [],
  wine_bar: [],
  brewery: ["brewery"],
  food_truck: ["food_truck", "mobile_food", "mobile food services"],
  catering: ["catering"],
};

const TYPE_TAGS: Record<string, string[]> = {
  restaurant: [],
  qsr: ["quick_service", "fast_casual", "fast_food"],
  fsr: ["full_service", "casual_dining"],
  // `concept:*` is the current axis; `cuisine:coffee` is the pre-2026-09 dialect.
  cafe: ["concept:coffee", "concept:tea", "concept:boba", "concept:juice", "cuisine:coffee", "cuisine:tea", "cuisine:juice"],
  bar: [],
  club: ["concept:nightclub", "concept:club", "nightclub"],
  wine_bar: ["concept:wine_bar"],
  brewery: ["concept:brewery"],
  food_truck: [],
  catering: [],
};

const QSR_SERVICE = /\b(quick[\s_-]?service|qsr|limited[\s_-]?service|fast[\s_-]?food|fast[\s_-]?casual|counter[\s_-]?service)\b/i;
const FSR_SERVICE = /\b(full[\s_-]?service|sit[\s_-]?down|fine[\s_-]?dining|table[\s_-]?service|casual[\s_-]?dining|upscale[\s_-]?casual|upscale[\s_-]?dining)\b/i;
const QSR_FORMAT = /\b(smash\s*burger|taco shop|taqueria|taco stand|hot dog|kiosk|food court|hamburger restaurant|burger joint|burger stand|poke|bowl chain|bowl shop|fry shop|fried chicken|hot chicken|take[\s_-]?out only|take[\s_-]?out restaurant|drive[\s_-]?throu?gh)\b/i;
const FSR_FORMAT = /\b(steakhouse|omakase|tasting menu|trattoria|brasserie|bistro|shabu|hot\s*pot|korean\s+bbq|k-?bbq|sushi restaurant|izakaya|prix fixe)\b/i;
const WINE_BAR_LABEL = /\bwine[\s-]?bar\b/i;
const CLUB_LABEL = /\b(night[\s-]?club|dance[\s-]?club)\b/i;
const CAFE_LABEL = /\b(coffee shop|coffeehouse|caf[eé]|tea house|tea shop|juice bar|acai|smoothie bar)\b/i;
const CAFE_FALSE = /\bcafeteria\b/i;

// Bakery, dessert, ice cream and donut shops are snack bars (NAICS 722515),
// the same group as coffee and juice, so they share the Cafe pill. A lead
// typed as a restaurant stays a restaurant even with a dessert menu focus.
const SNACK_BAR_TYPES = new Set(["bakery", "dessert", "ice cream", "donut", "donut shop"]);
const SNACK_BAR_TAGS = ["concept:bakery", "concept:dessert", "concept:ice-cream", "concept:donut"];
const FOOD_TRUCK_TYPE = /\b(food[\s_-]?truck|mobile[\s_-]?food)\b/i;

export type LeadForCategory = {
  restaurant_type?: string | null;
  tags?: string[] | null;
  lead_analysis_json?: {
    establishment_type?: string | null;
    establishment_type_label?: string | null;
    alcohol_program?: string | null;
    alcohol_detail?: string | null;
    scale_scope?: string | null;
    operator_profile?: {
      operator_scale?: string | null;
      ownership_model?: string | null;
      expansion_kind?: string | null;
      basis?: string | null;
    } | null;
  } | null;
};

function normalizeToken(value: unknown): string {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[_/]+/g, " ")
    .replace(/\s+/g, " ");
}

/**
 * Pill → stored cuisine ids. Mirrors CUISINE_FAMILY in the backend's
 * scripts/lib/concept_taxonomy.py; keep the two in step.
 */
const CUISINE_TAGS: Record<string, string[]> = {
  mexican: ["cuisine:mexican", "cuisine:tex-mex"],
  japanese: ["cuisine:japanese", "cuisine:sushi", "cuisine:ramen"],
  italian: ["cuisine:italian", "cuisine:pizza"],
  korean: ["cuisine:korean"],
  chinese: ["cuisine:chinese", "cuisine:taiwanese"],
  vietnamese: ["cuisine:vietnamese"],
  thai: ["cuisine:thai"],
  indian: ["cuisine:indian", "cuisine:pakistani", "cuisine:nepalese", "cuisine:bangladeshi", "cuisine:sri-lankan"],
  french: ["cuisine:french"],
  mediterranean: [
    "cuisine:mediterranean",
    "cuisine:persian",
    "cuisine:middle-eastern",
    "cuisine:lebanese",
    "cuisine:turkish",
    "cuisine:israeli",
    "cuisine:moroccan",
    "cuisine:afghan",
  ],
  greek: ["cuisine:greek"],
  american: [
    "cuisine:american",
    "cuisine:burger",
    "cuisine:bbq",
    "cuisine:soul-food",
    "cuisine:cajun",
    "cuisine:southern",
  ],
  seafood: ["cuisine:seafood"],
  caribbean: ["cuisine:caribbean", "cuisine:jamaican", "cuisine:cuban", "cuisine:haitian", "cuisine:puerto-rican"],
  latin_american: [
    "cuisine:salvadoran",
    "cuisine:peruvian",
    "cuisine:brazilian",
    "cuisine:colombian",
    "cuisine:venezuelan",
    "cuisine:argentinian",
    "cuisine:latin-american",
  ],
  filipino: ["cuisine:filipino"],
  hawaiian: ["cuisine:hawaiian"],
  asian: [
    "cuisine:asian",
    "cuisine:asian-fusion",
    "cuisine:malaysian",
    "cuisine:indonesian",
    "cuisine:singaporean",
    "cuisine:burmese",
    "cuisine:laotian",
    "cuisine:cambodian",
    "cuisine:mongolian",
  ],
  african: ["cuisine:african", "cuisine:ethiopian", "cuisine:nigerian"],
};

const OPERATOR_VALUES = new Set(OPERATOR_FILTER_OPTIONS.map((option) => option.value));

const CHAIN_SCOPES = new Set(["national_chain", "regional_chain", "chain"]);
const EXPANSION_SCOPES = new Set(["multi_location_expansion", "small_chain", "local_expansion", "second_location", "small_multi"]);
const PROFILE_BASES = new Set(["brand_registry", "other_sites", "other_sites+llm", "name_ordinal", "web_research", "source_evidence"]);

/** Only these say what the operator class rests on; the filters ignore the rest. */
export const isOperatorProfileBasis = (value: string): boolean => PROFILE_BASES.has(operatorToken(value));

function operatorToken(value: unknown): string {
  return normalizeToken(value).replace(/[\s-]+/g, "_");
}

/** Registry and sibling-site evidence establish footprint, not franchise ownership. */
export function getSupportedOperatorProfile(profile: {
  operator_scale?: unknown;
  ownership_model?: unknown;
  basis?: unknown;
} | null | undefined): { operator_scale: string; ownership_model: string; basis: string } | null {
  if (!profile) return null;
  const basis = operatorToken(profile.basis);

  if (!PROFILE_BASES.has(basis)) return null;

  return {
    operator_scale: operatorToken(profile.operator_scale),
    ownership_model: basis === "source_evidence" ? operatorToken(profile.ownership_model) : "unknown",
    basis,
  };
}

function operatorFromScope(value: unknown): "independent" | "local_expansion" | "chain" | "franchise" | null {
  const scope = operatorToken(value);

  if (scope === "franchise" || scope === "franchisee" || scope === "franchise_expansion") return "franchise";

  if (CHAIN_SCOPES.has(scope)) return "chain";

  if (EXPANSION_SCOPES.has(scope)) return "local_expansion";

  if (
    scope === "independent" ||
    scope === "independent_operator" ||
    scope === "first_location" ||
    scope === "single_location"
  ) {
    return "independent";
  }

  return null;
}

export function sanitizeOperators(values: unknown): string[] {
  if (!Array.isArray(values)) return [];

  return values
    .map((value) => String(value).trim().toLowerCase())
    .filter((value) => OPERATOR_VALUES.has(value));
}

/**
 * One operator class per lead, from the most reliable signal down:
 * operator_profile (deterministic basis) → scale:* tag → scale_scope.
 * Returns null when nothing on the row says.
 */
export function classifyOperator(
  restaurant: LeadForCategory,
): "independent" | "local_expansion" | "chain" | "franchise" | null {
  const analysis = restaurant.lead_analysis_json ?? {};
  const profile = getSupportedOperatorProfile(analysis.operator_profile);

  if (profile) {
    if (profile.ownership_model === "franchisee") return "franchise";

    if (profile.operator_scale === "national_chain" || profile.operator_scale === "regional_chain") return "chain";

    if (profile.operator_scale === "second_location" || profile.operator_scale === "small_multi") {
      return "local_expansion";
    }

    if (profile.operator_scale === "first_location") return "independent";
  }

  const tags = Array.isArray(restaurant.tags) ? restaurant.tags : [];

  const classes = new Set(tags.flatMap((tag) => {
    if (typeof tag !== "string" || !/^scale:/i.test(tag)) return [];
    const category = operatorFromScope(tag.slice("scale:".length));

    return category ? [category] : [];
  }));

  if (classes.size > 1) return null;

  if (classes.size === 1) return classes.values().next().value ?? null;

  return operatorFromScope(analysis.scale_scope);
}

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

/** Stored spellings for a server-side `tags` overlap: `cuisine:x` plus the bare legacy `x`. */
export function cuisineStoredTagValues(cuisines: string[]): string[] {
  const namespaced = cuisineTagValues(cuisines);

  return [...namespaced, ...namespaced.map((tag) => tag.replace(/^cuisine:/, ""))];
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

const CATEGORY_TAG = /^(?:concept|cuisine|scale):[a-z0-9][a-z0-9 _&/-]{0,60}$/i;

/** Older rows store the bare value, so `italian` counts like `cuisine:italian`. */
const BARE_CATEGORY_TAGS = new Set(
  [...Object.values(TYPE_TAGS), ...Object.values(CUISINE_TAGS)].flat().map((tag) => tag.replace(/^cuisine:/, ""))
);

/** True for a tag that the filters in this file read. */
export function isCategoryTag(tag: string): boolean {
  return CATEGORY_TAG.test(tag) || BARE_CATEGORY_TAGS.has(tag);
}

function hasAnyTag(tags: string[], wanted: string[]): boolean {
  if (!wanted.length) return false;
  const set = new Set(tags);

  return wanted.some((tag) => set.has(tag) || set.has(tag.replace(/^cuisine:/, "")));
}

function analysisText(restaurant: LeadForCategory): string {
  const analysis = restaurant.lead_analysis_json ?? {};

  return normalizeToken(
    [
      restaurant.restaurant_type,
      analysis.establishment_type,
      analysis.establishment_type_label,
      analysis.alcohol_program,
      analysis.alcohol_detail,
    ].join(" ")
  );
}

function conceptSignals(restaurant: LeadForCategory) {
  const tags = Array.isArray(restaurant.tags) ? restaurant.tags : [];
  const type = normalizeToken(restaurant.restaurant_type);
  const label = analysisText(restaurant);
  const analysis = restaurant.lead_analysis_json ?? {};
  const establishment = normalizeToken(analysis.establishment_type);

  const isWineBar =
    type === "wine bar" ||
    hasAnyTag(tags, TYPE_TAGS.wine_bar) ||
    WINE_BAR_LABEL.test(label);

  const isClub =
    type === "nightclub" ||
    type === "club" ||
    hasAnyTag(tags, TYPE_TAGS.club) ||
    CLUB_LABEL.test(label);

  const isCafe =
    type === "cafe" ||
    type === "cafes" ||
    type === "beverage" ||
    type === "snack beverage" ||
    type.includes("nonalcoholic beverage") ||
    establishment === "cafe" ||
    establishment === "coffee shop" ||
    establishment === "juice bar" ||
    ((SNACK_BAR_TYPES.has(type) ||
      SNACK_BAR_TYPES.has(establishment) ||
      hasAnyTag(tags, SNACK_BAR_TAGS)) &&
      !isGenericRestaurantType(type, establishment)) ||
    hasAnyTag(tags, TYPE_TAGS.cafe) ||
    (CAFE_LABEL.test(label) && !CAFE_FALSE.test(label));

  // The analyzer's establishment_type counts when restaurant_type is empty.
  const isBar =
    (type === "bar" || type === "bar lounge" || (!type && establishment === "bar")) &&
    !isWineBar &&
    !isClub;

  const isBrewery = type === "brewery" || establishment === "brewery";

  const isFoodTruck =
    type === "food truck" ||
    FOOD_TRUCK_TYPE.test(type) ||
    establishment === "food truck";

  const isCatering = type === "catering" || establishment === "catering";

  return { tags, type, label, isWineBar, isClub, isCafe, isBar, isBrewery, isFoodTruck, isCatering };
}

const GENERIC_RESTAURANT_FORMATS = new Set(["deli", "prepared food", "ghost kitchen"]);

function isGenericRestaurantType(type: string, establishment: string): boolean {
  return (
    type === "restaurant" ||
    type === "restaurants" ||
    type === "eating place" ||
    type.includes("eating places") ||
    type === "serv restaurant" ||
    // Limited-service formats with no service style of their own.
    GENERIC_RESTAURANT_FORMATS.has(type) ||
    GENERIC_RESTAURANT_FORMATS.has(establishment) ||
    establishment === "restaurant"
  );
}

export function classifyRestaurantService(
  restaurant: LeadForCategory
): "qsr" | "fsr" | "restaurant" | null {
  const { tags, type, label, isWineBar, isClub, isCafe, isBar, isBrewery, isFoodTruck, isCatering } =
    conceptSignals(restaurant);

  if (isCafe || isWineBar || isClub || isBar || isBrewery || isFoodTruck || isCatering) {
    return null;
  }

  const analysis = restaurant.lead_analysis_json ?? {};
  const labelOnly = normalizeToken(analysis.establishment_type_label);
  const establishment = normalizeToken(analysis.establishment_type);

  const explicitQsr =
    QSR_SERVICE.test(labelOnly) ||
    QSR_SERVICE.test(type) ||
    hasAnyTag(tags, TYPE_TAGS.qsr);

  const explicitFsr =
    FSR_SERVICE.test(labelOnly) ||
    FSR_SERVICE.test(type) ||
    hasAnyTag(tags, TYPE_TAGS.fsr);

  if (explicitQsr && !explicitFsr) return "qsr";

  if (explicitFsr && !explicitQsr) return "fsr";

  if (explicitQsr && explicitFsr) {
    return FSR_SERVICE.test(labelOnly) ? "fsr" : "qsr";
  }

  if (/\bbowl\b/.test(labelOnly) && /\b(bbq|korean)\b/.test(labelOnly)) return "qsr";

  if (QSR_FORMAT.test(labelOnly) || QSR_FORMAT.test(label)) return "qsr";

  if (FSR_FORMAT.test(labelOnly) || FSR_FORMAT.test(label)) return "fsr";

  if (isGenericRestaurantType(type, establishment)) return "restaurant";

  return null;
}

function matchesConceptPill(restaurant: LeadForCategory, pill: string): boolean {
  const signals = conceptSignals(restaurant);
  const service = classifyRestaurantService(restaurant);

  switch (pill) {
    case "cafe":
      return signals.isCafe;
    case "bar":
      return signals.isBar;
    case "wine_bar":
      return signals.isWineBar;
    case "club":
      return signals.isClub;
    case "brewery":
      return signals.isBrewery;
    case "food_truck":
      return signals.isFoodTruck;
    case "catering":
      return signals.isCatering;
    case "restaurant":
      return service === "restaurant" || service === "qsr" || service === "fsr";
    case "qsr":
      return service === "qsr";
    case "fsr":
      return service === "fsr";
    default:
      return false;
  }
}

export function matchesCategoryFilters(
  restaurant: LeadForCategory,
  conceptType: string[],
  cuisine: string[],
  operator: string[] = [],
): boolean {
  const wantedOperator = sanitizeOperators(operator);

  if (wantedOperator.length) {
    const actual = classifyOperator(restaurant);

    if (!actual || !wantedOperator.includes(actual)) return false;
  }

  const types = sanitizeConceptTypes(conceptType);
  const tags = Array.isArray(restaurant.tags) ? restaurant.tags : [];
  const currentType = String(restaurant.restaurant_type || "").trim().toLowerCase();

  if (types.length && !types.some((pill) => matchesConceptPill(restaurant, pill))) {
    return false;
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

/**
 * The pills a lead matches, as compact keys: `type:<pill>`, `cuisine:<pill>`,
 * `operator:<class>`. Built with the list's own predicate, so the map can
 * filter every pin exactly like the list without shipping tags and analysis
 * JSON to the browser. Pair with `matchesCategoryKeys`.
 */
export function categoryKeys(restaurant: LeadForCategory): string[] {
  const keys: string[] = [];

  for (const { value } of TYPE_FILTER_OPTIONS) {
    if (matchesConceptPill(restaurant, value)) keys.push(`type:${value}`);
  }

  for (const { value } of CUISINE_FILTER_OPTIONS) {
    if (matchesCategoryFilters(restaurant, [], [value])) keys.push(`cuisine:${value}`);
  }

  const operator = classifyOperator(restaurant);

  if (operator) keys.push(`operator:${operator}`);

  return keys;
}

/** `matchesCategoryFilters` over keys from `categoryKeys`: any pill within an
 *  axis, every axis that has a selection. */
export function matchesCategoryKeys(
  keys: readonly string[],
  conceptType: string[],
  cuisine: string[],
  operator: string[] = [],
): boolean {
  const set = new Set(keys);

  const axis = (prefix: string, wanted: string[]) =>
    !wanted.length || wanted.some((value) => set.has(`${prefix}:${value}`));

  return (
    axis("operator", sanitizeOperators(operator)) &&
    axis("type", sanitizeConceptTypes(conceptType)) &&
    axis("cuisine", sanitizeCuisines(cuisine))
  );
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

  if (cuisineTags.length) next = next.overlaps("tags", cuisineStoredTagValues(cuisine));

  return next;
}

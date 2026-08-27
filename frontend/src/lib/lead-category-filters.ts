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
  { value: "cafe", label: "Cafe", emoji: "☕" },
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
  cafe: ["cuisine:coffee", "cuisine:tea", "cuisine:juice"],
  bar: [],
  club: ["concept:nightclub", "concept:club", "nightclub"],
  wine_bar: ["concept:wine_bar"],
  brewery: [],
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
const FOOD_TRUCK_TYPE = /\b(food[\s_-]?truck|mobile[\s_-]?food)\b/i;

type LeadForCategory = {
  restaurant_type?: string | null;
  tags?: string[] | null;
  lead_analysis_json?: {
    establishment_type?: string | null;
    establishment_type_label?: string | null;
    alcohol_program?: string | null;
    alcohol_detail?: string | null;
  } | null;
};

function normalizeToken(value: unknown): string {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[_/]+/g, " ")
    .replace(/\s+/g, " ");
}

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
    hasAnyTag(tags, TYPE_TAGS.cafe) ||
    (CAFE_LABEL.test(label) && !CAFE_FALSE.test(label));
  const isBar = (type === "bar" || type === "bar lounge") && !isWineBar && !isClub;
  const isBrewery = type === "brewery" || establishment === "brewery";
  const isFoodTruck =
    type === "food truck" ||
    FOOD_TRUCK_TYPE.test(type) ||
    establishment === "food truck";
  const isCatering = type === "catering" || establishment === "catering";
  return { tags, type, label, isWineBar, isClub, isCafe, isBar, isBrewery, isFoodTruck, isCatering };
}

function isGenericRestaurantType(type: string, establishment: string): boolean {
  return (
    type === "restaurant" ||
    type === "restaurants" ||
    type === "eating place" ||
    type.includes("eating places") ||
    type === "serv restaurant" ||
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
): boolean {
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

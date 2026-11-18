/**
 * Retail subcategories grouped the way Toast sells into retail (David, 2026-11-18).
 *
 * The analyzer stores only a coarse `retail_category` ("grocery_market",
 * "health_beauty", ...), so the subcategory is read from the analyst's
 * establishment label, then the restaurant_type, then the name, with the
 * coarse category as the last fallback. In each text the rule that matches
 * earliest wins: "Liquor store / convenience market" is a bottle shop,
 * "Convenience store with off-sale beer" is a convenience store.
 */
import { isRetailDisplay, isRetailLead } from "@/lib/lead-kind";
import { classifyOperator, OPERATOR_FILTER_OPTIONS, type CategoryOption } from "@/lib/lead-category-filters";

type Rule = { value: string; label: string; re: RegExp };

export type RetailGroup = { title: string; options: CategoryOption[] };

const R = (value: string, label: string, re: RegExp): Rule => ({ value, label, re });

const GROUPS: Array<{ title: string; rules: Rule[] }> = [
  {
    title: "Convenience Store",
    rules: [
      R("gas_station", "Gas station / truck stop", /\b(gas(oline)? station|fuel|truck[- ]?stop|travel (center|plaza)|chevron|shell|arco)\b/),
      R("convenience", "Convenience store", /\b(convenience|c-store|mini[- ]?mart|minimart|food mart|kwik|quick stop|corner store|bodega)\b/),
    ],
  },
  {
    title: "Bottle Shop",
    rules: [R("liquor", "Liquor / beer / wine", /\b(liquor|bottle shop|wine (shop|store|&|and)|wines?\b(?! bar)|spirits|beer (&|and) wine|off[- ]sale|package store|bevmo)\b/)],
  },
  {
    title: "Grocery / Specialty Food",
    rules: [
      R("international_grocery", "International grocery", /\b(asian|latin[oa]?|mexican|korean|japanese|chinese|indian|halal|international|mediterranean|persian|african|caribbean|filipino|vietnamese|european|carniceria|tienda|h mart|mercado)\b.*\b(market|grocery|grocer|mart|supermarket|goods)\b|\b(mercado|carniceria|tienda|h mart)\b/),
      R("butcher_seafood", "Butcher / seafood", /\b(butcher|meat market|meats?\b|seafood market|fish market|poultry|carniceria)\b/),
      R("candy", "Candy / chocolate", /\b(candy|chocolat\w*|confection\w*|sweets|pick[- ]and[- ]mix)\b/),
      R("produce", "Produce / farmers market", /\b(produce|farmers?'? market|fruit|farm stand)\b/),
      R("specialty_food", "Specialty food", /\b(specialty food|gourmet|cheese|olive oil|spice|tea shop|provisions|deli)\b/),
      R("grocery", "Grocery", /\b(grocery|groceries|grocer|supermarket|market|food store)\b/),
    ],
  },
  {
    title: "General Retail",
    rules: [
      R("jewelry_luggage", "Jewelry / luggage", /\b(jewel\w*|diamonds?|watch(es)?|luggage|handbags?)\b/),
      R("shoes", "Shoes", /\b(shoes?|footwear|sneakers?|sandals?|boots)\b/),
      R("clothing", "Clothing", /\b(apparel|cloth\w*|fashion|boutique|wear|streetwear|vintage|formalwear|bridal|denim|lingerie|thrift)\b/),
      R("beauty", "Beauty / cosmetics", /\b(beauty supply|beauty (store|retail|products)|cosmetic\w*|makeup|perfume\w*|fragrance|skin ?care (products|store|retail))\b/),
      R("cards_games", "Trading cards / video games", /\b(trading cards?|cards and collectibles|tcg|collectibles|video games?|gaming|game store|pok[eé]mon)\b/),
      R("gifts_toys", "Gifts / toys / hobby", /\b(gifts?|toys?|hobby|novelty|candles?|souvenir|party supply|pop culture|stationery|crafts?)\b/),
      R("florist", "Florist / garden", /\b(florist|flowers?|floral|garden|nursery|plants?)\b/),
      R("pet", "Pet", /\b(pets?|dog|cat|puppy|pups|canine|feline|grooming|feed (&|and) pets?)\b/),
      R("sporting", "Sporting goods", /\b(sporting goods|sports? (store|shop|equipment)|bicycles?|bikes?|cyclery|golf (equipment|shop|store)|outdoor (gear|store)|running company|gear)\b/),
      R("books_office", "Books / office", /\b(books?|bookshop|bookstore|office supply|stationer)\b/),
      R("art_supply", "Art supply", /\b(art supply|art supplies)\b/),
      R("fabric", "Fabric", /\b(fabric|quilt\w*|sewing|yarn)\b/),
      R("electronics", "Electronics", /\b(electronics?|wireless|cell ?phones?|computers?|gaming pc|tech store)\b/),
      R("home_decor", "Home decor", /\b(home d[eé]cor|decor|home goods|housewares|kitchen goods|bedding|linens?|antiques?|rugs?)\b/),
      R("auto", "Auto parts / tires / car wash", /\b(auto parts|tires?|car wash|auto (repair|service|body)|automotive)\b/),
      R("marine", "Marine", /\b(marine|boats?|tackle|bait)\b/),
      R("hardware", "Hardware / paint", /\b(hardware|paint store|paint supply|locksmith)\b/),
      R("music", "Music", /\b(music (store|shop)|instruments?|guitars?|records? (store|shop)|vinyl)\b/),
      R("general_merch", "General merchandise", /\b(general (store|merchandise)|department store|variety store|dollar (store|tree|general)|discount (store|retail)|off-price|bin store)\b/),
    ],
  },
  {
    // Storefronts outside the Toast retail table, so every lead still has one category.
    title: "Services & Other",
    rules: [
      R("salon_spa", "Salon / spa", /\b(salon|nails?|lash\w*|brows?|barber\w*|hair|spa|med ?spa|aesthetic\w*|wax\w*|massage|tanning|beauty|skin ?care|skin)\b/),
      R("fitness", "Fitness studio / gym", /\b(fitness|gym|pilates|yoga|barre|crossfit|boxing|cycling studio|training (facility|studio|club)|athletic club|athletics|lagree|bootcamp)\b/),
      R("recreation", "Entertainment / recreation", /\b(entertainment|arcade|escape room|pickleball|golf|cinema|theater|theatre|bowling|trampoline|playground|playhouse|claw|vr|virtual reality|sim racing|paint(ing)? studio|pottery studio|recreation)\b/),
      R("medical", "Medical / wellness", /\b(clinic|medical|dental|dentist|therapy|chiropract\w*|urgent care|emergency|er|pediatric|dermatology|orthopedic|physicians?|health ?care|wellness|pharmacy|optometr\w*|vet(erinary)?|psych\w*|spine|gastro\w*)\b/),
      R("cannabis", "Cannabis dispensary", /\b(cannabis|dispensary|marijuana)\b/),
      R("classes", "Classes / education", /\b(martial arts?|taekwondo|karate|jiu[- ]?jitsu|dance|ballet|cheer|music lessons|tutoring|academy|school|ninja)\b/),
      R("other", "Other retail", /(?!)/),
    ],
  },
];

/** Leads of these kinds are hidden from the retail feed (David, 2026-11-18). */
const HIDDEN_RULES: Rule[] = [
  R("tobacco_vape", "Tobacco / vape", /\b(tobacco|vape|vapor|smoke shop|cigar|hookah|smoke)\b/),
  R("furniture", "Furniture", /\b(furniture|mattress\w*|furnishings?)\b/),
  R("flooring", "Flooring / building materials", /\b(flooring|floor (source|covering|store)|tile|countertops?|cabinets?|lumber|building (materials|supply)|remodel\w*)\b/),
  R("appliances", "Appliances", /\b(appliances?|kitchen appliance)\b/),
  R("art_dealer", "Art dealers", /\b(art gallery|fine art|art dealer|galler(y|ies))\b/),
  R("home_center", "Home centers", /\b(home cent(er|re)|home depot|lowe'?s|home improvement)\b/),
  R("childcare", "Childcare", /\b(daycare|day care|child ?care|preschool|pre-school|learning cent(er|re)|montessori|early learning|nursery school|infants?|toddlers?)\b/),
];

const RULES: Rule[] = [...HIDDEN_RULES, ...GROUPS.flatMap((group) => group.rules)];
const GAS_RE = GROUPS[0].rules[0].re;
const HIDDEN = new Set(HIDDEN_RULES.map((rule) => rule.value));

/** The coarse analyzer category, used only when no text matched. */
const CATEGORY_FALLBACK: Record<string, string> = {
  grocery_market: "grocery",
  liquor_store: "liquor",
  apparel_accessories: "clothing",
  pet: "pet",
  sporting_outdoor: "sporting",
  electronics: "electronics",
  hobby_gifts: "gifts_toys",
  education_childcare: "classes",
  health_beauty: "salon_spa",
  fitness: "fitness",
  entertainment: "recreation",
  home_furniture: "home_decor",
  general_merchandise: "general_merch",
};

export const RETAIL_FILTER_GROUPS: RetailGroup[] = GROUPS.map((group) => ({
  title: group.title,
  options: group.rules.map(({ value, label }) => ({ value, label, emoji: "" })),
}));

const VALUES = new Set(GROUPS.flatMap((group) => group.rules.map((rule) => rule.value)));
const LABELS = new Map(RULES.map((rule) => [rule.value, rule.label]));

type RetailLead = {
  restaurant_name?: string | null;
  restaurant_type?: string | null;
  retail_category?: unknown;
  lead_analysis_json?: object | null;
};

function earliest(text: string): string | null {
  let best: { value: string; at: number } | null = null;
  for (const rule of RULES) {
    const at = text.search(rule.re);
    if (at >= 0 && (!best || at < best.at)) best = { value: rule.value, at };
  }
  return best?.value ?? null;
}

const clean = (value: unknown) =>
  typeof value === "string" ? value.toLowerCase().replace(/_/g, " ").trim() : "";

export function retailSubcategory(lead: RetailLead): string {
  const analysis = (lead.lead_analysis_json ?? {}) as Record<string, unknown>;
  for (const text of [
    clean(analysis.establishment_type_label) || clean(analysis.establishment_type),
    clean(lead.restaurant_type),
    clean(lead.restaurant_name),
  ]) {
    let value = text ? earliest(text) : null;
    // "Convenience store / gasoline station" is a fuel site first.
    if (value === "convenience" && GAS_RE.test(text)) value = "gas_station";
    if (value) return value;
  }
  const category = clean(analysis.retail_category) || clean(lead.retail_category);
  return CATEGORY_FALLBACK[category.replace(/ /g, "_")] ?? "other";
}

export function retailSubcategoryLabel(value: string | null): string | null {
  return value ? LABELS.get(value) ?? null : null;
}

export function isHiddenRetailSubcategory(value: string | null): boolean {
  return value !== null && HIDDEN.has(value);
}

export function sanitizeRetailSubcategories(values: unknown): string[] {
  if (!Array.isArray(values)) return [];
  return values.map((value) => String(value)).filter((value) => VALUES.has(value));
}

/** Operator scale label for a tag ("Independent", "Local expansion", "Chain", "Franchise"). */
export function operatorLabel(lead: Parameters<typeof classifyOperator>[0]): string | null {
  const value = classifyOperator(lead);
  return OPERATOR_FILTER_OPTIONS.find((option) => option.value === value)?.label ?? null;
}

/**
 * Retail list filter. Hidden kinds never show from the retail table (food-feed
 * markets are untouched). A selection keeps only retail leads in those subcategories.
 */
export function matchesRetailFilter(lead: RetailLead & { lead_kind?: string | null }, selected: string[]): boolean {
  const retail = isRetailDisplay(lead);
  const value = retail ? retailSubcategory(lead) : null;
  if (isRetailLead(lead) && isHiddenRetailSubcategory(value)) return false;
  return !selected.length || (value !== null && selected.includes(value));
}

// What each user sells into: the onboarding survey and settings write these
// to profiles.operator_types_wanted / service_styles_wanted / lead_timing.
// The values match the newsletter-readiness migration
// (supabase/migrations/20261007000000_newsletter_readiness.sql and the
// backend lead_classifications vocabulary), so the drafter can match leads
// to what each user actually sells into instead of one "independents only"
// rule for everyone.

export type ChoiceOption = {
  id: string;
  label: string;
  description?: string;
};

/** Stored values (lead_classifications.operator_type). */
export const OPERATOR_TYPES = [
  "independent_first",
  "local_expansion",
  "regional_group",
  "franchise_unit",
  "national_chain",
  "relocation",
  "reopening",
  "ownership_change",
  "concept_swap",
] as const;

export type OperatorType = (typeof OPERATOR_TYPES)[number];

/**
 * Survey choices. Each choice stores one or more operator types; a choice
 * shows as selected when any of its types is stored.
 */
export const OPERATOR_TYPE_CHOICES: Array<ChoiceOption & { types: OperatorType[] }> = [
  {
    id: "first-time-independents",
    label: "First-time independents",
    description: "A new owner's first restaurant",
    types: ["independent_first"],
  },
  {
    id: "local-expansions",
    label: "Second locations and local groups",
    description: "A local brand opening its next spot",
    types: ["local_expansion"],
  },
  {
    id: "franchise-units",
    label: "Franchise units",
    description: "A franchisee opening a branded unit",
    types: ["franchise_unit"],
  },
  {
    id: "chains",
    label: "Regional and national chains",
    description: "Corporate-run multi-unit brands",
    types: ["regional_group", "national_chain"],
  },
  {
    id: "changes",
    label: "Relocations, reopenings and ownership changes",
    description: "A known operator moving, returning or a new owner taking over",
    types: ["relocation", "reopening", "ownership_change", "concept_swap"],
  },
];

/** Stored values (lead_classifications.service_style). */
export const SERVICE_STYLE_CHOICES: ChoiceOption[] = [
  { id: "full_service", label: "Full service" },
  { id: "fast_casual", label: "Fast casual" },
  { id: "qsr", label: "Quick service (QSR)" },
  { id: "cafe_coffee", label: "Cafe and coffee" },
  { id: "bakery_dessert", label: "Bakery and dessert" },
  { id: "bar_nightlife", label: "Bars and nightlife" },
  { id: "food_hall_stall", label: "Food hall stalls" },
  { id: "ghost_kitchen", label: "Ghost kitchens" },
  { id: "catering_mobile", label: "Catering and mobile" },
  { id: "grocery_market", label: "Grocery and markets" },
];

const SERVICE_STYLE_IDS = new Set(SERVICE_STYLE_CHOICES.map((choice) => choice.id));

/** The current survey's timing ids (stored in profiles.lead_timing). */
export const TIMING_CHOICES: ChoiceOption[] = [
  { id: "initial-filing", label: "Initial filing" },
  { id: "permitting", label: "Permitting" },
  { id: "buildout", label: "Buildout" },
  { id: "pre-open", label: "Pre open" },
  { id: "newly-operational", label: "Newly operational" },
];

const TIMING_IDS = TIMING_CHOICES.map((choice) => choice.id);

function slug(value: string): string {
  return value.trim().toLowerCase().replace(/[\s_]+/g, "-");
}

function strings(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .map((entry) => (typeof entry === "string" ? entry.trim() : ""))
      .filter(Boolean);
  }

  if (typeof value === "string" && value.trim()) {
    const text = value.trim();

    if (text.startsWith("[")) {
      try {
        return strings(JSON.parse(text));
      } catch {
        return [text];
      }
    }

    return [text];
  }

  return [];
}

const LEGACY_TIMING: Record<string, string> = {
  concept: "initial-filing",
  filing: "initial-filing",
  "initial-filing": "initial-filing",
  permits: "permitting",
  permitting: "permitting",
  systems: "buildout",
  "build-out": "buildout",
  buildout: "buildout",
  construction: "buildout",
  prelaunch: "pre-open",
  "pre-launch": "pre-open",
  preopen: "pre-open",
  "pre-open": "pre-open",
  hiring: "pre-open",
  "opening-soon": "pre-open",
  "newly-opened": "newly-operational",
  "newly-open": "newly-operational",
  "just-opened": "newly-operational",
  "newly-operational": "newly-operational",
};

/**
 * One timing vocabulary. Surveys before July 2026 stored concept, prelaunch,
 * systems, hiring and newly-opened; the current survey stores
 * initial-filing, permitting, buildout, pre-open and newly-operational.
 * Unknown values are dropped. Order follows the lifecycle.
 */
export function normalizeLeadTiming(value: unknown): string[] {
  const found = new Set(
    strings(value)
      .map((entry) => LEGACY_TIMING[slug(entry)])
      .filter((entry): entry is string => Boolean(entry)),
  );

  return TIMING_IDS.filter((id) => found.has(id));
}

/** Stored operator types, validated and in vocabulary order. */
export function normalizeOperatorTypes(value: unknown): OperatorType[] {
  const found = new Set(strings(value).map((entry) => entry.trim().toLowerCase().replace(/[\s-]+/g, "_")));

  return OPERATOR_TYPES.filter((type) => found.has(type));
}

/** Stored service styles, validated and in choice order. */
export function normalizeServiceStyles(value: unknown): string[] {
  const found = new Set(strings(value).map((entry) => entry.trim().toLowerCase().replace(/[\s-]+/g, "_")));

  return SERVICE_STYLE_CHOICES.flatMap((choice) =>
    SERVICE_STYLE_IDS.has(choice.id) && found.has(choice.id) ? [choice.id] : [],
  );
}

/** Survey choice ids -> stored operator types. */
export function operatorTypesForChoices(choiceIds: readonly string[]): OperatorType[] {
  const types = new Set<OperatorType>();

  for (const choice of OPERATOR_TYPE_CHOICES) {
    if (choiceIds.includes(choice.id)) choice.types.forEach((type) => types.add(type));
  }

  return OPERATOR_TYPES.filter((type) => types.has(type));
}

/** Stored operator types -> survey choice ids (a choice is on when any of its types is stored). */
export function choicesForOperatorTypes(value: unknown): string[] {
  const stored = new Set<string>(normalizeOperatorTypes(value));

  return OPERATOR_TYPE_CHOICES.flatMap((choice) =>
    choice.types.some((type) => stored.has(type)) ? [choice.id] : [],
  );
}

/**
 * "Every format" shortcut: selects all choices, or clears them when all are
 * already selected. Ticking every format is how a user says "any": the
 * backend seed and the admin treat a full list as no format preference.
 */
export function toggleAllChoices(selected: readonly string[], options: readonly ChoiceOption[]): string[] {
  const all = options.map((option) => option.id);

  return all.every((id) => selected.includes(id)) ? [] : all;
}

/**
 * True when a Supabase/PostgREST error means the column does not exist yet
 * (migration not applied), so callers can skip the new fields instead of
 * failing the whole save.
 */
export function isMissingColumnError(
  error: { code?: string | null; message?: string | null } | null | undefined,
): boolean {
  if (!error) return false;

  if (error.code === "42703" || error.code === "PGRST204") return true;
  const message = (error.message ?? "").toLowerCase();

  return /column .* does not exist/.test(message) || message.includes("schema cache");
}

/**
 * The structured half of the analyzer's output, prepared for rendering.
 *
 * The backend writes twelve classification fields into `lead_analysis_json`
 * and seven more into `opening_estimate_json`. Until now the panel rendered
 * two of them — `establishment_type_label` (spliced into a sentence) and
 * `development_stage` (as a status fallback) — and dropped the rest, so a rep
 * never saw the alcohol program, the build cost tier, whether the operator has
 * run a restaurant before, what the space used to be, or which filing drove
 * the timing call. This module closes that gap.
 *
 * Three rules govern what survives to a card:
 *
 *  1. Unknowns are dropped, not rendered. The analyzer writes "unknown" far
 *     more often than a real value (1,915 of 5,193 visible prod leads have
 *     `investment_level: unknown`), and a row of "Unknown" reads as a broken
 *     product.
 *  2. Absence is dropped, not rendered. "No prior business found at this
 *     address" is an internal observation; on a card it reads as an argument
 *     against the lead we chose to show.
 *  3. Stored values are inconsistent — "Independent" and "independent" and
 *     "Independent operator" all occur — so everything is normalized before
 *     it is compared or displayed.
 */

import { timingPresentation } from "@/lib/timing-presentation";
import type { Restaurant } from "@/lib/api";
import { classifyOperator, getSupportedOperatorProfile } from "@/lib/lead-category-filters";
import { isRetailDisplay } from "@/lib/lead-kind";
import { asArray, asRecord, toCleanString } from "@/lib/lead-summary";

export interface LeadAnalysisFact {
  label: string;
  value: string;
  /** Longer explanation, shown as a title attribute. */
  detail?: string;
}

/**
 * Values that mean "we don't know" in any of the casings the analyzer has
 * written over the life of the pipeline.
 */
const UNKNOWN_TOKENS = new Set([
  "unknown",
  "unclear",
  "undetermined",
  "unidentified",
  "not_determined",
  "not_specified",
  "unspecified",
  "n_a",
  "na",
  "none_identified",
  "tbd",
  "null",
  "other",
]);

/** Values that assert absence. Never shown — see rule 2 above. */
const ABSENCE_RE =
  /^(no|none|not)\b|(\bno (prior|current|previous)\b)|(\bnot (found|identified|available)\b)/i;

/**
 * Comparison key for a stored value. Wider than `normalizeToken` from
 * lead-summary: the analyzer writes "n/a" and "N.A." as well as "not_specified",
 * so slashes and dots collapse to the same separator as spaces and hyphens.
 */
function factToken(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[\s./-]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function humanize(value: string): string {
  return value
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

/**
 * Clean a stored classification value, or return null when it carries no
 * information a customer should see.
 */
export function cleanFactValue(value: unknown, maxWords = 14): string | null {
  const text = toCleanString(value);

  if (!text) return null;

  if (UNKNOWN_TOKENS.has(factToken(text))) return null;

  if (ABSENCE_RE.test(text)) return null;

  // "Unspecified retail storefront", "Unknown scale", "Operator scale not verified".
  if (/\b(unknown|unspecified|unconfirmed|unclassified|unidentified|not verified)\b/i.test(text)) return null;

  // Free-text escapees ("Owner Joey Acromwell (first venture unknown)") are
  // fine up to a point; past it the field is prose that belongs in the brief.
  if (text.split(/\s+/).length > maxWords) return null;

  return /[a-z]/.test(text) && !/[A-Z]/.test(text) ? humanize(text) : text;
}

/**
 * `notable_flags` mixes customer-meaningful observations with triage codes
 * ("DEAD:insufficient_public_proof", "REVIEW:camouflaged_entity"). Only the
 * explicitly listed flags reach a card; anything unrecognised is dropped
 * rather than humanized, so a new triage code can never leak by default.
 */
const BRAND_EXPANSION_FLAG = {
  label: "Existing operator expanding",
  detail:
    "The operator already trades under this brand elsewhere — a proven, financed buyer opening another location.",
};

const FLAG_LABELS: Record<string, { label: string; detail: string }> = {
  // The analyzer wrote this flag in three spellings over time; all three mean the same thing.
  "valid:brand_expansion": BRAND_EXPANSION_FLAG,
  brand_expansion: BRAND_EXPANSION_FLAG,
  "valid:pre_open_no_footprint": {
    label: "Pre-open, filings only",
    detail:
      "Active permits or licences with no public web footprint yet — an early lead, ahead of the listings.",
  },
  multi_permit_buildout: {
    label: "Multi-permit build-out",
    detail: "More than one permit is open on the space, which points to a full build-out rather than a cosmetic refresh.",
  },
  a2_occupancy: {
    label: "A-2 assembly occupancy",
    detail: "Permitted as an assembly occupancy — the classification used for dining rooms and bars.",
  },
  closed_predecessor: {
    label: "Prior tenant closed",
    detail: "The previous business at this address has closed, leaving the space to a new operator.",
  },
  valid_new_opening: {
    label: "Confirmed new opening",
    detail: "Evidence supports this being a new opening rather than a renewal or refiling.",
  },
  exact_address_match: {
    label: "Address confirmed",
    detail: "Public records match this exact street address, not just the block or the city.",
  },
};

export function getNotableFlagFacts(restaurant: Restaurant): LeadAnalysisFact[] {
  const flags = asArray(asRecord(restaurant.lead_analysis_json).notable_flags);
  const seen = new Set<string>();

  return flags.flatMap((flag): LeadAnalysisFact[] => {
    if (typeof flag !== "string") return [];
    const entry = FLAG_LABELS[flag.trim().toLowerCase()];

    if (!entry || seen.has(entry.label)) return [];
    seen.add(entry.label);

    return [{ label: "Signal", value: entry.label, detail: entry.detail }];
  });
}

/**
 * Alcohol program plus its free-text detail, e.g. "Full bar — Type 47 on
 * application". `alcohol_detail` is populated on 1,790 visible prod leads and
 * has never been rendered.
 */
function getAlcoholFact(analysis: Record<string, unknown>): LeadAnalysisFact | null {
  const program = cleanFactValue(analysis.alcohol_program);
  const detail = toCleanString(analysis.alcohol_detail);

  if (!program) return null;

  return {
    label: "Alcohol",
    value: program,
    detail: detail && detail.length <= 240 ? detail : undefined,
  };
}

/**
 * Which record drove the opening-timing call. `primary_basis` is set on 4,315
 * visible prod leads; the panel used it only to guess whether a permit existed.
 */
function getTimingBasisFact(restaurant: Restaurant): LeadAnalysisFact | null {
  const timing = timingPresentation(restaurant);

  if (timing.conflictingFuture) return null;

  return timing.basis ? { label: "Timing based on", value: timing.basis } : null;
}

/**
 * Entitlement and land-use cases. Present on only 13 visible prod leads today,
 * but when present it is the single most concrete pre-open record we hold, and
 * the panel reduced it to a boolean.
 */
export function getEntitlementFacts(restaurant: Restaurant): LeadAnalysisFact[] {
  return asArray(asRecord(restaurant.lead_analysis_json).entitlement_cases)
    .slice(0, 3)
    .flatMap((entry): LeadAnalysisFact[] => {
      const record = asRecord(entry);
      const caseType = toCleanString(record.case_type);
      const status = cleanFactValue(record.status);

      if (!caseType || !status) return [];
      const interpretation = toCleanString(record.interpretation);

      return [
        {
          label: `${caseType} case`,
          value: status,
          detail: interpretation && interpretation.length <= 240 ? interpretation : undefined,
        },
      ];
    });
}

const OPERATOR_SCALE_LABELS: Record<string, string> = {
  first_location: "First location",
  second_location: "Second location",
  small_multi: "Small multi-unit operator",
  regional_chain: "Regional chain",
  national_chain: "National chain",
};

const OWNERSHIP_LABELS: Record<string, string> = {
  independent: "independent",
  franchisee: "franchisee",
  corporate: "corporate",
  restaurant_group: "restaurant group",
};

/**
 * The scale axis from the structured operator profile, when a deterministic
 * tell (brand registry, sibling site, ordinal in the entity name) decided it.
 * The model's free-text scale_scope_label stays as the fallback.
 */
export function getOperatorScaleFact(analysis: Record<string, unknown>): LeadAnalysisFact | null {
  const profile = asRecord(analysis.operator_profile);
  const supported = getSupportedOperatorProfile(profile);

  if (!supported) return null;
  const scale = supported.operator_scale;
  const scaleLabel = OPERATOR_SCALE_LABELS[scale];
  const ownership = OWNERSHIP_LABELS[supported.ownership_model];

  if (!scaleLabel && !ownership) return null;

  const evidence = asArray(profile.evidence)
    .map((item) => toCleanString(item))
    .filter((item): item is string => Boolean(item));

  return {
    label: "Scale",
    value: scaleLabel
      ? (ownership ? `${scaleLabel} · ${ownership}` : scaleLabel)
      : ownership.charAt(0).toUpperCase() + ownership.slice(1),
    detail: evidence.length ? evidence.join("; ").slice(0, 240) : undefined,
  };
}

/** Cuisine ids from the concept axis, humanized ("Mexican, Seafood"). */
export function getCuisineFact(analysis: Record<string, unknown>): LeadAnalysisFact | null {
  const concept = asRecord(analysis.concept);

  const cuisines = asArray(concept.cuisine)
    .map((item) => toCleanString(item))
    .filter((item): item is string => Boolean(item))
    .slice(0, 3);

  if (!cuisines.length) return null;
  const basis = toCleanString(concept.basis);

  const BASIS_DETAIL: Record<string, string> = {
    maps_category: "From the Google Maps listing category.",
    yelp_category: "From the Yelp listing category.",
    name: "From an explicit word in the trade name.",
    analysis_label: "From the analyst's establishment label.",
    legacy_tags: "Carried from an earlier classification.",
    llm: "Named by a cited source in the evidence.",
  };

  return {
    label: "Cuisine",
    value: cuisines.map(humanize).join(", "),
    detail: basis ? BASIS_DETAIL[basis] : undefined,
  };
}

/**
 * The classification facts, in the order a rep reads them: what it is, how big,
 * what it costs to fit out, whether it pours, who is behind it, what was there
 * before, and what dated the timing.
 */
export function getLeadAnalysisFacts(restaurant: Restaurant): LeadAnalysisFact[] {
  const analysis = asRecord(restaurant.lead_analysis_json);
  // Retail headers already carry the operator scale in their category chip.
  const retailOperatorShown = isRetailDisplay(restaurant) && classifyOperator(restaurant) !== null;
  const operatorScale = retailOperatorShown ? null : getOperatorScaleFact(analysis);

  const simple: Array<[string, unknown]> = [
    ["Format", analysis.establishment_type_label ?? analysis.establishment_type],
    ["Scale", operatorScale || retailOperatorShown ? null : (analysis.scale_scope_label ?? analysis.scale_scope)],
    ["Investment", analysis.investment_level],
    ["Operator", analysis.operator_experience],
    ["Previously", analysis.prior_location_use],
  ];

  const facts: LeadAnalysisFact[] = [];
  const seen = new Set<string>();

  const push = (fact: LeadAnalysisFact | null) => {
    if (!fact) return;
    const key = `${fact.label}:${fact.value}`.toLowerCase();

    if (seen.has(key)) return;
    seen.add(key);
    facts.push(fact);
  };

  for (const [label, raw] of simple) {
    const value = cleanFactValue(raw);

    if (value) push({ label, value });

    if (label === "Format") {
      push(getCuisineFact(analysis));
      push(operatorScale);
    }
  }

  push(getAlcoholFact(analysis));
  push(getTimingBasisFact(restaurant));
  getEntitlementFacts(restaurant).forEach(push);
  getNotableFlagFacts(restaurant).forEach(push);

  return facts;
}

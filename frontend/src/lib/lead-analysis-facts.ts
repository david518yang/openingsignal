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

import type { Restaurant } from "@/lib/api";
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
const FLAG_LABELS: Record<string, { label: string; detail: string }> = {
  "valid:brand_expansion": {
    label: "Existing operator expanding",
    detail:
      "The operator already trades under this brand elsewhere — a proven, financed buyer opening another location.",
  },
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
const BASIS_LABELS: Record<string, string> = {
  permit_based: "Building permit",
  license_based: "Licence record",
  routine_inspection: "Health inspection",
  web_research: "Web and press coverage",
  press_coverage: "Press coverage",
  mixed_signals: "Several records",
};

function getTimingBasisFact(estimate: Record<string, unknown>): LeadAnalysisFact | null {
  const raw = toCleanString(estimate.primary_basis);
  if (!raw) return null;
  const token = factToken(raw);
  if (UNKNOWN_TOKENS.has(token)) return null;
  return { label: "Timing based on", value: BASIS_LABELS[token] ?? humanize(raw) };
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

/**
 * The classification facts, in the order a rep reads them: what it is, how big,
 * what it costs to fit out, whether it pours, who is behind it, what was there
 * before, and what dated the timing.
 */
export function getLeadAnalysisFacts(restaurant: Restaurant): LeadAnalysisFact[] {
  const analysis = asRecord(restaurant.lead_analysis_json);
  const estimate = asRecord(restaurant.opening_estimate_json);

  const simple: Array<[string, unknown]> = [
    ["Format", analysis.establishment_type_label ?? analysis.establishment_type],
    ["Scale", analysis.scale_scope_label ?? analysis.scale_scope],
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
  }
  push(getAlcoholFact(analysis));
  push(getTimingBasisFact(estimate));
  getEntitlementFacts(restaurant).forEach(push);
  getNotableFlagFacts(restaurant).forEach(push);

  return facts;
}

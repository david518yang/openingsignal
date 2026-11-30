/**
 * Single chokepoint for LLM- and analyst-generated prose that gets rendered to
 * customers (lead briefs, opening-analysis reasoning, manual-audit notes).
 *
 * Two independent failure modes are screened here:
 *
 *  1. NEGATIVE text — copy that asserts the lead does not exist ("No positive
 *     evidence confirms X at this address", "assessed as non-viable"). Shipping
 *     this to a customer is strictly worse than shipping nothing: the lead is
 *     display-eligible, so we are telling them a lead we chose to show them is
 *     fake.
 *  2. INTERNAL text — pipeline jargon that leaked out of the analysis layer
 *     (workflow ids, rule codes, snake_case column names, kill-guard language).
 *
 * Callers must treat `null` as "render something else", never as "render an
 * empty panel". Suppression is deliberately biased toward false positives: a
 * suppressed-but-fine brief costs us a slightly more generic sentence, while a
 * rendered-but-negative brief costs us the customer's trust in the whole feed.
 */

import { stripPrivatePressAttribution } from "@/lib/private-press";

/**
 * Collapse whitespace and reject blank/non-string input.
 */
export function toCleanText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.replace(/\s+/g, " ").trim();

  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Reduce inline markdown links to their anchor text and drop bare URLs, so the
 * jargon scanner never trips on underscores or ids that live inside a citation
 * href rather than in the prose itself.
 */
export function stripLinkTargets(text: string): string {
  return text
    .replace(/\[([^\]]*)\]\([^)\s]*\)/g, "$1")
    .replace(/https?:\/\/\S+/g, " ");
}

/**
 * Social handles are content, not vocabulary.
 *
 * The snake_case rule below cannot tell `quality_bucket_reason` from
 * `@jimmys_famous_burger`, and it was costing us the second kind: 26 of the 41
 * snake_case hits across visible prod leads on 2026-08-05 were Instagram
 * handles inside otherwise excellent write-ups ("The Instagram handle
 * @jimmys_famous_burger is live"), and each one suppressed the whole brief.
 *
 * An `@` prefix is the reliable tell — every handle in that sample carried one,
 * and no leaked column name did. Handles are removed before the scan so the
 * rule still catches a genuine identifier elsewhere in the same sentence.
 */
export function stripSocialHandles(text: string): string {
  return text.replace(/@[a-z0-9._]+/gi, " ");
}

/**
 * Copy that reads to a customer as "this business is not real".
 *
 * Every pattern is anchored on an existence/evidence noun rather than a bare
 * negation, so ordinary descriptive copy survives: "no franchise affiliation",
 * "no alcohol program", "no drive-thru", "no seating plan" must all pass.
 *
 * All patterns are non-global (no /g), so `.test()` is stateless, and none
 * nest quantifiers, so none can backtrack catastrophically.
 */
export const NEGATIVE_ANALYSIS_PATTERNS: readonly RegExp[] = [
  // --- Original detector (retained verbatim in behaviour) ---
  /\bfailed to (?:return|find|locate|retrieve)\b/i,
  /\bsearch results? (?:failed|returned no|did not return)\b/i,
  /\binsufficient (?:data|information|evidence)\b/i,
  /\bunable to (?:find|determine|verify|locate|confirm|establish)\b/i,
  /\bcould not (?:find|determine|verify|locate|confirm|establish)\b/i,
  /\bno (?:data|information|evidence) (?:was )?(?:returned|found|available)\b/i,
  /\b(?:status|details?) (?:remains?|is) unclear\b/i,
  /\bmissing (?:key |critical )?(?:data|information|details?)\b/i,

  // --- Existence denial (the shapes actually reaching customers) ---
  // "No positive evidence confirms Joe & The Juice at this address"
  // "No concrete evidence of any kind was found for this lead."
  /\bno (?:positive|concrete|corroborating|supporting|direct|verifiable|credible) (?:evidence|signals?|indicators?|records?|filings?)\b/i,
  /\bno evidence (?:of|that|for|to|whatsoever|at all|exists|was)\b/i,
  // "No official filings, web presence, or any other evidence connect X to Y"
  /\bno official (?:filings?|records?|registrations?|documentation)\b/i,
  /\bno (?:web|online|digital|internet) presence\b/i,
  /\bzero (?:positive )?(?:evidence|signals?|records?|filings?)\b/i,
  // "Without a single positive signal, existence cannot be established."
  /\bwithout (?:a single|any) (?:positive )?(?:signal|evidence|indicator|record|filing)s?\b/i,
  // "All evidence sections (...) return No data"
  /\breturn(?:s|ed|ing)? no (?:data|results?|evidence|records?)\b/i,
  /\bdoes not (?:exist|appear to exist)\b/i,
  /\bcannot be (?:confirmed|established|verified|substantiated|determined)\b/i,
  /\b(?:existence|presence) (?:cannot|could not|can not) be\b/i,
  /\bunsubstantiated\b/i,
  // "Unverified source record on record for Chicha San Chen at ..."
  /\bunverified source record\b/i,
  // "...this lead is assessed as non-viable."
  /\bnon-?viable\b/i,
  // "...could be a phantom concept or incorrect name/address"
  /\bphantom\b/i,
  /\bincorrect name\s*\/\s*address\b/i,
];

/**
 * Pipeline-internal vocabulary that must never appear in customer copy.
 *
 * The snake_case rule is the general catch — it covers the specific leaking
 * keys (manual_lead_audit_status_repair_reason, manual_review_source,
 * quality_bucket_reason, notable_flags) plus any future column name, without
 * needing an ever-growing enumeration.
 */
export const INTERNAL_JARGON_PATTERNS: readonly RegExp[] = [
  /\bwf_[0-9a-z]{3,}\b/i, // workflow ids, e.g. wf_a62c43fa
  /\bfalse kill reversed\b/i,
  /\babsence[-\s]of[-\s]evidence sweep\b/i,
  /\bdeterministic kill guards?\b/i,
  /\((?:[RD]\d{1,3})(?:\s*[,;/]\s*[RD]\d{1,3})*\)/, // "(R22)", "(D1, D2)"
  // "gate" and "check" used to sit in this list and cost us a real lead:
  // AN'S GATE D5, an airport-themed gelato shop in the Top Gun House, had its
  // whole brief suppressed because its own name matched the rule-code shape.
  // The remaining words only precede a code when we are citing a triage rule.
  /\b(?:rule|guard|criterion|policy|per)\s+[RD]\d{1,3}\b/i,
  /\bsection\s+\d{1,3}\b/i, // "Section 8"
  /\b[a-z][a-z0-9]*(?:_[a-z0-9]+)+\b/i, // any snake_case identifier
  /\b(?:staging|prod)[-_ ]?mirror\b/i,
  /\bdisplay[-_ ]eligible\b/i,
  /\btombstoned?\b/i,
  /\bkill tags?\b/i,
  /\bhard[-_ ]?lock(?:ed)?\b/i,
];

export function isNegativeAnalysisText(text: string): boolean {
  return NEGATIVE_ANALYSIS_PATTERNS.some((pattern) => pattern.test(text));
}

export function containsInternalJargon(text: string): boolean {
  const prose = stripSocialHandles(stripLinkTargets(text));

  return INTERNAL_JARGON_PATTERNS.some((pattern) => pattern.test(prose));
}

/**
 * The only function panels should call. Returns customer-safe prose, or `null`
 * when the text must not be shown — in which case the caller is responsible for
 * substituting positive, evidence-grounded copy.
 */
export function sanitizeCustomerAnalysisText(value: unknown): string | null {
  const text = toCleanText(value);

  if (!text) return null;
  const stripped = stripPrivatePressAttribution(text);

  if (!stripped) return null;

  if (isNegativeAnalysisText(stripped)) return null;

  if (containsInternalJargon(stripped)) return null;

  return stripped;
}

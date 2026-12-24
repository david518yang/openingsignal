import { isFieldDump } from "@/lib/plain-label";

/**
 * Operator tools (lead_ops, pulse imports, research sweeps) stored their own
 * working labels in evidence `note`: "Muse pulse 2026-10-12 PHL: …",
 * "SW pulse research 2026-10-12: …", "W tab: plain-English card copy …",
 * "held-leads review 2026-10-12".
 * Press and social cards read `note` as their description, so customers saw
 * the label. Keep the sentence after the label; drop notes that are only
 * operator bookkeeping. The backend twin is `split_internal_note` in
 * scripts/ops/lead_ops.py; keep the two patterns in step.
 */
const INTERNAL_LABEL =
  /^\s*(?:research:\s*)?(?:[^:\n]{0,40}\b(?:muse|pulse)\b[^:\n]{0,30}|[^:\n]{0,40}\b(?:research|ground truth|permit dump)(?: \d{4}-\d{2}-\d{2})?(?: \([a-z]+\))?|[A-Z]{1,2} tab|tab [A-Z]|(Matt|[a-z]+-[a-z]+ review \d{4}-\d{2}-\d{2}(?: \([^)\n]{0,80}\))?))\s*:\s*/i;

const INTERNAL_ONLY =
  /^(?:(?:(?:muse |sw |co )?pulse(?: research)?|research|sw research|fw permit dump|held-lead web check|[a-z]+-[a-z]+ review \d{4}-\d{2}-\d{2}|audit(?: synthesis)?)(?: \d{4}-\d{2}-\d{2}(?: [a-z]{2,6})?)?(?:\s+|$))?(?:brief(?: from the latest research)?|curated card copy|verified brief|customer-ready pass|plain-english card copy from the verified research notes|brief rewritten from the cited (?:press|source)|round \d+|web-verified|opened|replace brief containing doubt wording|real pre-open; brief missing)?\.?$/i;

/**
 * Agent and lane bookkeeping: "Nov 24 A14 live web-verified operational brief",
 * "hc5 brief from live sources", "Applied by Claude agent per David's docket".
 * The backend twin is `_INTERNAL_CARD_TEXT` in scripts/ops/lead_ops.py. A bare
 * letter+digit is not here: "the A16 team" is a restaurant group.
 */
const AGENT_MARKER =
  /\b(?:claude|gemini|codex|grok|sonnet|haiku|lead_ops|blind[- ]check|verified by|web-verified|live-verified|live-gated|live-checked|copy polish|applied by|coordinator|docket|backfill|dry[- ]run|wave\d+|hc\d+[\w-]*|te11\d\d|nov\d\d[a-z]?(?:-[a-z0-9]+)?|align-promote|review-resolve|card copy|verify-\d{8}|verifier|live check|per live web|door[_ ]check|(?:prod|staging)(?: still)? says|lead says|brief itself says|manually read the venue source|checked against existing lead|no opening date inferred)\b/i;

/** "… is the CFO per David." cites one of us, not a source. "per David Chang" is a guest. */
const OWN_WORD = /\bper (?:David|Matt)\b(?! [A-Z])/;

/** A sentence that is only a stored status code, such as "OPEN_UNKNOWN_DATE;". */
const BARE_ENUM = /^[A-Z]{2,}(?:_[A-Z0-9]+)+[.;]?$/;

/** The customer-facing part of an evidence note, or null when none is left. */
export function customerEvidenceNote(value: unknown): string | null {
  if (typeof value !== "string") return null;

  // "RECORD_ID=…; RECORD_NAME=…" is a raw source row, not a sentence.
  if (isFieldDump(value)) return null;
  const label = value.match(INTERNAL_LABEL);

  // "Matt: mark it just-opened" is an instruction to the operator, and
  // "held-leads review 2026-10-12: wrong open badge; …" is reviewer reasoning.
  if (label?.[1]) return null;
  const rest = value.slice(label?.[0].length ?? 0).trim();

  if (INTERNAL_ONLY.test(rest)) return null;
  // "hc1: Venue IG says …" — an agent label before the colon; keep the sentence after it.
  const agentLabel = rest.match(/^([^:\n]{1,90}):\s+/);
  const text = agentLabel && AGENT_MARKER.test(agentLabel[1]) ? rest.slice(agentLabel[0].length) : rest;

  // Drop whole sentences that carry agent bookkeeping.
  const kept = text
    .split(/(?<=[.;])\s+/)
    .filter((sentence) => !AGENT_MARKER.test(sentence) && !OWN_WORD.test(sentence) && !BARE_ENUM.test(sentence))
    .join(" ")
    .trim()
    .replace(/;$/, "");

  return kept.length >= 12 ? kept : null;
}

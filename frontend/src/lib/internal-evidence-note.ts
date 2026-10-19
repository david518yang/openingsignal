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
  /^\s*(?:research:\s*)?(?:[^:\n]{0,40}\b(?:muse|pulse)\b[^:\n]{0,30}|[^:\n]{0,40}\b(?:research|ground truth|permit dump)(?: \d{4}-\d{2}-\d{2})?(?: \([a-z]+\))?|[A-Z]{1,2} tab|tab [A-Z]|(Matt|[a-z]+-[a-z]+ review \d{4}-\d{2}-\d{2}))\s*:\s*/i;

const INTERNAL_ONLY =
  /^(?:(?:(?:muse |sw |co )?pulse(?: research)?|research|sw research|fw permit dump|held-lead web check|[a-z]+-[a-z]+ review \d{4}-\d{2}-\d{2}|audit(?: synthesis)?)(?: \d{4}-\d{2}-\d{2}(?: [a-z]{2,6})?)?(?:\s+|$))?(?:brief(?: from the latest research)?|curated card copy|verified brief|customer-ready pass|plain-english card copy from the verified research notes|brief rewritten from the cited (?:press|source)|round \d+|web-verified|opened|replace brief containing doubt wording|real pre-open; brief missing)?\.?$/i;

/** The customer-facing part of an evidence note, or null when none is left. */
export function customerEvidenceNote(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const label = value.match(INTERNAL_LABEL);
  // "Matt: mark it just-opened" is an instruction to the operator, and
  // "held-leads review 2026-10-12: wrong open badge; …" is reviewer reasoning.
  if (label?.[1]) return null;
  const rest = value.slice(label?.[0].length ?? 0).trim();
  return INTERNAL_ONLY.test(rest) ? null : rest;
}

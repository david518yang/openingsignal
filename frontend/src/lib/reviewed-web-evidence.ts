import { savedEvidenceRecords } from "@/lib/saved-evidence";
import { isPrivatePressPayload } from "@/lib/private-press";
import { customerSourceUrl } from "@/lib/customer-source-links";

/** Exact reviewed-source aliases; arbitrary web research variants stay separate. */
const NOLA_REVIEW_SOURCES = new Set([
  "web_research:nola_project_review_20260911",
  "web_research:nola_primary_review_20260910",
  "web_research:nola_operating_review_20260911",
]);

export function reviewedWebEvidenceSource(source: string): string {
  return NOLA_REVIEW_SOURCES.has(source) ? "web_research" : source;
}

const PARTICIPANT_LABELS: Record<string, string> = {
  employer_job_posting: "Employer opening-team recruitment",
  project_broker_announcement: "Project broker announcement",
  project_architect_portfolio: "Project architect portfolio",
};

/** Preserve the participant's role; never relabel a broker as the operator. */
export function reviewedWebResultFallback(entry: Record<string, unknown>) {
  const kind = typeof entry.source_type === "string" ? entry.source_type : "";

  const title = Object.prototype.hasOwnProperty.call(PARTICIPANT_LABELS, kind)
    ? PARTICIPANT_LABELS[kind] : undefined;

  const excerpt = typeof entry.excerpt === "string" ? entry.excerpt.trim() : "";

  return title && excerpt ? { title, snippet: excerpt } : undefined;
}

/** This reviewed source stores a top-level citation, not search results. */
export function isReviewedLocationWebSource(source: string): boolean {
  return source === "web_research:official_location";
}

function rejectedReview(record: Record<string, unknown>): boolean {
  const gate = record.evidence_gate && typeof record.evidence_gate === "object"
    ? record.evidence_gate as Record<string, unknown> : {};

  return record.found === false || record.rejected === true || Boolean(record.revoked_at || record.rejected_at || record.rejected_reason)
    || record.held === true || record.requires_review === true
    || record.may_mirror_publicly === false || gate.may_mirror_publicly === false
    || record.name_match === false || record.address_match === false
    || gate.name_match === false || gate.address_match === false
    || /rejected|revoked|held|unverified|candidate|internal|context|superseded|needs_review|pending_review|ambiguous/i.test(
      [record.verification_status, record.status, record.relevance, gate.relevance, gate.status].filter(Boolean).join(" "));
}

/** Build only a reviewed citation; never traverse raw search candidates or audit history. */
export function reviewedLocationWebRecords(evidence: Record<string, unknown>): Record<string, unknown>[] {
  return Object.entries(evidence).filter(([source]) => isReviewedLocationWebSource(source))
    .flatMap(([, payload]) => savedEvidenceRecords(payload))
    .flatMap(record => {
      if (rejectedReview(record) || isPrivatePressPayload(record)) return [];

      const assertion = record.source_assertion && typeof record.source_assertion === "object"
        ? record.source_assertion as Record<string, unknown> : {};

      if (assertion.basis !== "direct_source_review" || rejectedReview(assertion) || isPrivatePressPayload(assertion)) return [];
      const url = customerSourceUrl(record.source_url);
      const title = typeof record.source_title === "string" ? record.source_title.trim() : "Reviewed location source";
      const snippet = typeof assertion.text === "string" ? assertion.text.trim() : "";

      if (!url || !snippet) return [];

      return [{ sources: [{ url, title, snippet, source_type: "Website" }] }];
    });
}

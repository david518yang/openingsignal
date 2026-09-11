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

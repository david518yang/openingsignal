import { test } from "node:test";
import assert from "node:assert/strict";
import { reviewedWebEvidenceSource, reviewedWebResultFallback } from "./reviewed-web-evidence";

test("only the three supervised NOLA source keys join existing web research", () => {
  for (const suffix of ["nola_project_review_20260911", "nola_primary_review_20260910", "nola_operating_review_20260911"]) {
    assert.equal(reviewedWebEvidenceSource(`web_research:${suffix}`), "web_research");
  }

  for (const source of ["web_research:unverified", "press_coverage", "web_research:nola_project_review_20260911_other"]) {
    assert.equal(reviewedWebEvidenceSource(source), source);
  }
});

test("participant excerpts retain exact role and wording", () => {
  const text = "Status: Opening 2027";
  assert.deepEqual(reviewedWebResultFallback({source_type: "project_architect_portfolio", excerpt: text}),
    {title: "Project architect portfolio", snippet: text});
  assert.equal(reviewedWebResultFallback({source_type: "project_broker_announcement", excerpt: text})?.title, "Project broker announcement");
  assert.equal(reviewedWebResultFallback({source_type: "employer_job_posting", excerpt: text})?.title, "Employer opening-team recruitment");

  for (const kind of ["third_party_news", "constructor", "toString", "__proto__"]) {
    assert.equal(reviewedWebResultFallback({source_type: kind, excerpt: text}), undefined);
  }

  assert.equal(reviewedWebResultFallback({source_type: "project_architect_portfolio"}), undefined);
});

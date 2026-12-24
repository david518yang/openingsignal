import React from "react";
import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { buildEvidenceFeed } from "../src/components/detail-panel/EvidenceFeed";
import { toPublicLead } from "../src/lib/public-lead";

import { consolidationFixture } from "./fixtures/evidence-consolidation";

const jobCardHtml = (job: Record<string, string | number | null | undefined>) => {
  const lead = {
    ...consolidationFixture,
    evidence: { job_postings: [{ entity_name: "Rushmans", platform: "culinary_agents", jobs: [{ title: "Line Cook", ...job }] }] },
  };

  const cards = buildEvidenceFeed(toPublicLead(lead)).filter((card) => card.type === "job_postings");
  assert.equal(cards.length, 1);

  return renderToStaticMarkup(<>{cards[0].render()}</>);
};

test("a job post shows its age only when the age is a number of 0 or more", () => {
  assert.ok(jobCardHtml({ posted_days_ago: 3, posted_text: "Posted 3 days ago" }).includes(">3d ago<"));
  assert.ok(jobCardHtml({ posted_days_ago: 0, posted_text: "Posted today" }).includes(">0d ago<"));
});

test("a job post with no known age shows the site's own words", () => {
  for (const age of [{}, { posted_days_ago: null }, { posted_days_ago: -4 }, { posted_days_ago: "" }]) {
    const html = jobCardHtml({ ...age, posted_text: "Expires in 5 days" });
    assert.ok(html.includes(">Expires in 5 days<"), html);
    assert.ok(!html.includes("d ago"), html);
  }
});

test("a job post with no age and no words shows only its title", () => {
  for (const job of [{}, { posted_days_ago: -4 }, { posted_text: "" }]) {
    const html = jobCardHtml(job);
    assert.ok(html.includes("Line Cook</span>"), html);
    assert.ok(!html.includes("d ago"), html);
  }
});

test("both spellings of part time get the grey style; full time does not", () => {
  for (const kind of ["part_time", "Part Time"]) assert.ok(jobCardHtml({ employment_type: kind }).includes("border-dashed"), kind);

  for (const kind of ["full_time", "Full Time", "Full/Part Time", ""]) assert.ok(!jobCardHtml({ employment_type: kind }).includes("border-dashed"), kind);
});

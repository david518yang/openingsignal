import React from "react";
import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { buildEvidenceFeed } from "../src/components/detail-panel/EvidenceFeed";
import { toPublicLead } from "../src/lib/public-lead";

import { consolidationFixture } from "./fixtures/evidence-consolidation";

const DAY_MS = 86_400_000;
const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS - 60_000).toISOString();

const jobCard = (job: Record<string, string | number | null | undefined>, collectedAt: string | null = daysAgo(0)) => {
  const lead = {
    ...consolidationFixture,
    evidence: { job_postings: [{ entity_name: "Rushmans", platform: "culinary_agents", collected_at: collectedAt, jobs: [{ title: "Line Cook", ...job }] }] },
  };

  const cards = buildEvidenceFeed(toPublicLead(lead)).filter((card) => card.type === "job_postings");
  assert.equal(cards.length, 1);

  return { date: cards[0].date, html: renderToStaticMarkup(<>{cards[0].render()}</>) };
};

const showsOnlyTitle = (html: string) => assert.ok(html.includes("Line Cook</span>"), html);

test("a job page read today shows the stored age", () => {
  assert.ok(jobCard({ posted_days_ago: 3, posted_text: "Posted 3 days ago" }).html.includes(">3d ago<"));
  assert.ok(jobCard({ posted_days_ago: 0, posted_text: "Posted today" }).html.includes(">0d ago<"));
});

test("a job page read 160 days ago: the post is 160 days older now, also in the card's day", () => {
  const { date, html } = jobCard({ posted_days_ago: 10, posted_text: "Posted 10 days ago" }, daysAgo(160));
  assert.ok(html.includes(">about 170d ago<"), html);
  assert.equal(date?.slice(0, 10), daysAgo(170).slice(0, 10));
});

test("no read day: no age, and no words that were true only on the read day", () => {
  for (const posted_text of ["Posted 3 days ago", "Posted today", "Expires in 4 days"]) showsOnlyTitle(jobCard({ posted_days_ago: 3, posted_text }, null).html);

  assert.ok(jobCard({ posted_days_ago: 3, posted_text: "Open until filled" }, null).html.includes(">Open until filled<"));
});

test("a post with no known age shows the site's words, never an empty or negative age", () => {
  for (const age of [{}, { posted_days_ago: null }, { posted_days_ago: -4 }, { posted_days_ago: "" }]) {
    const { html } = jobCard({ ...age, posted_text: "Expires in 4 days" });
    assert.ok(html.includes(">Expires in 4 days<"), html);
    assert.ok(!html.includes("d ago"), html);
  }

  for (const job of [{}, { posted_days_ago: -4 }, { posted_text: "" }, { posted_text: "Posted 3 days ago" }]) showsOnlyTitle(jobCard(job).html);
});

test("a countdown is shown for one day after the read and then left out", () => {
  assert.ok(jobCard({ posted_text: "Expires in 4 days" }, daysAgo(1)).html.includes(">Expires in 4 days<"));
  showsOnlyTitle(jobCard({ posted_text: "Expires in 4 days" }, daysAgo(2)).html);
});

test("both spellings of part time get the grey style; full time does not", () => {
  for (const kind of ["part_time", "Part Time"]) assert.ok(jobCard({ employment_type: kind }).html.includes("border-dashed"), kind);

  for (const kind of ["full_time", "Full Time", "Full/Part Time", ""]) assert.ok(!jobCard({ employment_type: kind }).html.includes("border-dashed"), kind);
});

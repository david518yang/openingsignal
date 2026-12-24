import React from "react";
import assert from "node:assert/strict";
import { before, mock, test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { EvidenceFeed } from "../src/components/detail-panel/EvidenceFeed";
import type { Restaurant } from "../src/lib/api";
import { getLeadTopLinks } from "../src/lib/lead-links";
import type { RestaurantEvidenceRow } from "../src/lib/restaurant-evidence-server";

let mergeEvidenceRows: typeof import("../src/lib/restaurant-evidence-server").mergeEvidenceRows;

before(async () => {
  mock.module("server-only", { namedExports: {} });
  ({ mergeEvidenceRows } = await import("../src/lib/restaurant-evidence-server"));
});

const row = (id: string, source: string, day: string, raw: Record<string, unknown>): RestaurantEvidenceRow => ({
  id, restaurant_id: "lead", source, collected_at: `2026-12-${day}T00:00:00Z`, raw_data: raw,
});

/** A website link saved by hand on 19 December hid everything older. */
const link = row("link", "web_research:manual_overlay", "19", { website: "https://noodle.example.com/", url: "https://noodle.example.com/" });

const reviewed = row("reviewed", "web_research:manual_overlay", "12", { website: "https://gazette.example.org/new-noodle-shop", url: "https://gazette.example.org/new-noodle-shop" });

const research = row("research", "web_research", "10", {
  summary: "The noodle shop is planned for spring.",
  opening_date: "Spring 2027",
  phones: ["619-555-0100"],
  results: [{ title: "Noodle shop signs lease", url: "https://citypaper.example.net/noodle-lease", snippet: "Lease signed.", relevance_score: 0.9 }],
});

const oldest = row("oldest", "web_research", "02", {
  summary: "First pass.",
  results: [{ title: "Old search", url: "https://stale.example.net/old", relevance_score: 0.9 }],
});

const evidenceOf = (...rows: RestaurantEvidenceRow[]) => mergeEvidenceRows(rows);

const cardOf = (...rows: RestaurantEvidenceRow[]) => renderToStaticMarkup(
  <EvidenceFeed restaurant={{ id: "lead", name: "Noodle", evidence: evidenceOf(...rows) } as Restaurant} />
);

test("a new link by hand does not hide the older reviewed link", () => {
  const html = cardOf(link, reviewed, research);
  assert.match(html, /noodle\.example\.com/);
  assert.match(html, /gazette\.example\.org\/new-noodle-shop/);
});

test("an older machine search stays off the card: no link, sentence, date or phone", () => {
  assert.doesNotMatch(JSON.stringify(evidenceOf(link, reviewed, research)), /citypaper|planned for spring|Spring 2027|555-0100/);
  assert.doesNotMatch(JSON.stringify(evidenceOf(research, oldest)), /stale\.example\.net/);
});

test("a newest research row keeps its own summary, and one row keeps the object shape", () => {
  assert.match(cardOf(research, row("early", "web_research:manual_overlay", "05", { website: "https://gazette.example.org/early" })), /planned for spring[\s\S]*gazette\.example\.org\/early/);
  assert.equal(Array.isArray(evidenceOf(research)?.web_research), false);
  assert.equal(Array.isArray(evidenceOf(research, oldest)?.web_research), false);
});

test("a revoked reviewed row stays hidden", () => {
  const revoked = { ...reviewed, raw_data: { website: "https://gazette.example.org/new-noodle-shop", revoked_at: "2026-12-20T00:00:00Z" } };
  assert.doesNotMatch(cardOf(link, revoked), /gazette/);
});

test("a link by hand is a plain source, never official, and the Maps link is left to its own place", () => {
  assert.doesNotMatch(cardOf(link), />Official</);
  const maps = row("maps", "web_research:manual_overlay", "19", { website: "https://www.google.com/maps/?cid=1" });
  assert.doesNotMatch(cardOf(maps), /cid=1/);
  assert.equal(Array.isArray(evidenceOf(link, { ...maps, collected_at: "2026-12-01T00:00:00Z" })?.web_research), false);
});

test("a reviewed list without titles shows its host, and its quote stays off the card", () => {
  const list = row("list", "web_research:manual_overlay", "03", { items: [{ url: "https://shopguide.example.org/pasadena", kind: "directory", quote: "Private words." }] });
  const html = cardOf(research, list);
  assert.match(html, /shopguide\.example\.org\/pasadena/);
  assert.doesNotMatch(html, /Private words/);
});

test("the top links read every web row", () => {
  const domains = getLeadTopLinks({ evidence: evidenceOf(research, { ...reviewed, collected_at: "2026-12-05T00:00:00Z" }) }).map((top) => top.domain);
  assert.deepEqual(domains.sort(), ["citypaper.example.net", "gazette.example.org"]);
});

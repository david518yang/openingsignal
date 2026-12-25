import React from "react";
import assert from "node:assert/strict";
import { before, mock, test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { EvidenceFeed } from "../src/components/detail-panel/EvidenceFeed";
import type { Restaurant } from "../src/lib/api";
import { getLeadTopLinks } from "../src/lib/lead-links";
import { sourceRecordUrl } from "../src/components/detail-panel/sourceUrls";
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

const topOf = (...rows: RestaurantEvidenceRow[]) => getLeadTopLinks({ evidence: evidenceOf(...rows) }).map((top) => top.url);

test("the newest reviewed row gives its links to the top row: results, sources or one bare address", () => {
  const saved = [{ url: "https://gazette.example.org/story", title: "Gazette" }];
  const url = "https://gazette.example.org/story";

  for (const raw of [{ results: saved }, { sources: saved }, { sources: saved, results: [] }, { url }]) {
    const newest = row("newest", "web_research:manual_overlay", "19", raw);
    assert.deepEqual(topOf(newest, research), [url], JSON.stringify(raw));
    assert.equal(sourceRecordUrl("web_research", evidenceOf(newest)?.web_research as Record<string, unknown>), url, JSON.stringify(raw));
  }
});

test("links by hand do not push the official website or a better page out of the top row", () => {
  const byHand = row("hand", "web_research:manual_overlay", "05", {
    sources: ["a", "b", "c", "d", "e"].map((name) => ({ url: `https://${name}.example.org/`, title: name })),
  });

  const maps = row("maps", "google_maps", "01", { place_id: "p1", website: "https://noodle.example.com/" });
  const top = topOf(research, byHand, maps);
  assert.equal(top.length, 4);
  assert.deepEqual(top.slice(0, 2), ["https://noodle.example.com/", "https://citypaper.example.net/noodle-lease"]);
});

test("an older reviewed row gives its links, not its sentence, day or phone", () => {
  const old = row("old", "web_research:manual_overlay", "05", {
    summary: "Opens in October.", opening_date: "October 2026", phones: ["619-555-0199"],
    sources: [{ url: "https://gazette.example.org/old", title: "Gazette", snippet: "Opens in October.", published_at: "2026-09-01" }],
  });

  assert.match(cardOf(research, old), /gazette\.example\.org\/old/);
  assert.doesNotMatch(JSON.stringify(evidenceOf(research, old)) + cardOf(research, old), /Opens in October|October 2026|555-0199/);
});

test("a Google search or redirect address is never a source", () => {
  const google = [
    "https://www.google.com/url?q=https://a.example.com", "https://www.google.com/search?q=noodle", "https://share.google/abc",
    "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZ", "https://maps.app.goo.gl/x", "https://www.google.com/maps/search/?api=1&query=noodle",
  ];

  for (const url of google) {
    const bad = row("bad", "web_research:manual_overlay", "05", { url });
    const list = row("list", "web_research:manual_overlay", "05", { sources: [{ url, title: "Search" }, { url: "https://gazette.example.org/ok" }] });
    assert.equal(Array.isArray(evidenceOf(research, bad)?.web_research), false, url);
    assert.doesNotMatch(cardOf(bad), /google|goo\.gl/, url);
    assert.doesNotMatch(cardOf(row("only", "web_research:manual_overlay", "05", { results: [{ url, title: "Search" }] })), /share\.google|goo\.gl|google\.com\/(?:url|search)|vertexai/, url);
    assert.match(cardOf(research, list), /gazette\.example\.org\/ok/);
    assert.doesNotMatch(cardOf(research, list), /share\.google|goo\.gl|google\.com\/(?:url|search)|vertexai/, url);
    assert.doesNotMatch(cardOf(list), /share\.google|goo\.gl|google\.com\/(?:url|search)|vertexai/, url);
  }

  const listing = row("listing", "web_research:manual_overlay", "19", { items: [{ url: "https://maps.google.com/?cid=2", title: "Google Maps listing" }] });
  assert.match(cardOf(listing), /cid=2/, "a reviewer's own list keeps its Maps listing");

  const site = row("site", "web_research:manual_overlay", "05", { url: "https://sites.google.com/view/noodle" });
  assert.match(cardOf(research, site), /sites\.google\.com/);
});

test("a machine search shows no Google redirect either: its text stays, its real links stay", () => {
  const redirect = { title: "Noodle: scale verification", url: "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZ", snippet: "Two shops." };

  const mixed = row("mixed", "web_research", "20", {
    summary: "Two shops in town.",
    results: [redirect, { title: "Noodle shop signs lease", url: "https://citypaper.example.net/noodle-lease", snippet: "Lease signed." }],
  });

  const only = row("only", "web_research", "20", { summary: "Two shops in town.", url: redirect.url, source_urls: [redirect.url], results: [redirect] });

  assert.deepEqual(getLeadTopLinks({ evidence: evidenceOf(mixed) }).map((item) => item.url), ["https://citypaper.example.net/noodle-lease"]);
  assert.match(cardOf(mixed), /citypaper\.example\.net/);
  assert.deepEqual(getLeadTopLinks({ evidence: evidenceOf(only) }), []);
  assert.match(cardOf(only), /Two shops in town/);

  for (const machine of [mixed, only]) assert.doesNotMatch(cardOf(machine), /vertexai|scale verification/);

  // The reviewed links behind the machine row keep their place.
  assert.deepEqual(getLeadTopLinks({ evidence: evidenceOf(only, reviewed) }).map((item) => item.url), ["https://gazette.example.org/new-noodle-shop"]);
});

/** Titles as the search stored them. The first eight are other businesses, the last two stand at the lead's own door. */
const closedTitles = [
  "SABY THAI RESTAURANT - CLOSED - Updated November 2026 - 80 Reviews", "ALANDALE BREWING COMPANY - CLOSED - Updated December 2026 - 105 E Jeff", "LA REYNA AZTECA & BREAKFAST - CLOSED",
  "The Spot - CLOSED, 3242 Halladay St, Ste 101, Santa Ana, CA 92705, US", "GNC - CLOSED - 165 S Western Ave, Los Angeles", "Reinholz Interiors - CLOSED \u2014 Yelp",
  "THE CURRY PIZZA COMPANY-GLENDORA - CLOSED", "SCISSORS & COMBS \u2013 CLOSED", "Olmos Perk - CLOSED, 5223 Mccullough Ave, Olmos Park, TX ...", "C4 DELI: THE CURE FOR THE COMMON - CLOSED",
];

test("the listing of a closed business is never the card's link", () => {
  const listing = "https://www.yelp.com/biz/before-this-shop";
  const article = { title: "Noodle shop signs lease", url: "https://citypaper.example.net/noodle-lease", snippet: "Lease signed." };

  for (const title of closedTitles) {
    const mixed = row("mixed", "web_research", "20", { summary: "Planned for spring.", results: [{ title, url: listing }, article] });
    assert.deepEqual(getLeadTopLinks({ evidence: evidenceOf(mixed) }).map((item) => item.url), [article.url], title);
    assert.doesNotMatch(cardOf(mixed), /before-this-shop|CLOSED/, title);

    const only = row("only", "web_research", "20", { summary: "Planned for spring.", results: [{ title, url: listing }] });
    assert.deepEqual(getLeadTopLinks({ evidence: evidenceOf(only) }), [], title);
    assert.match(cardOf(only), /Planned for spring/, "the card and its text stay");
  }
});

test("the same closed page under a title without the mark stays off too, in every row", () => {
  const closed = { title: closedTitles[0], url: "https://www.yelp.com/biz/saby-thai" };
  const again = { title: "Saby Thai Restaurant - Yelp", url: "https://m.yelp.com/biz/saby-thai?start=4" };
  const other = { title: "Noodle - Yelp", url: "https://www.yelp.com/biz/noodle" };
  const machine = row("machine", "web_research", "20", { summary: "Planned.", results: [closed, again, other] });
  const byHand = row("hand", "web_research:manual_overlay", "05", { url: again.url, sources: [again, { url: "https://gazette.example.org/ok" }] });

  assert.doesNotMatch(cardOf(machine, byHand), /saby-thai/i);
  assert.deepEqual(getLeadTopLinks({ evidence: evidenceOf(machine) }).map((item) => item.url), [other.url]);
  assert.match(cardOf(machine, byHand), /gazette\.example\.org\/ok/);

  // Two Maps places differ only in the query: one marked place does not close the other.
  const maps = row("maps", "web_research:manual_overlay", "19", { items: [{ url: "https://maps.google.com/?cid=1", title: "Saby - CLOSED" }, { url: "https://maps.google.com/?cid=2", title: "Noodle" }] });
  assert.match(cardOf(maps), /cid=2/);
  assert.doesNotMatch(cardOf(maps), /cid=1/);
});

test("only the directory's own mark counts, not the word in a name or a headline", () => {
  const titles = [
    "Closed Loop Coffee - Yelp", "CLOSED DOOR BAR - Updated May 2026", "Old diner closed, noodle shop to follow", "Noodle - TEMP. CLOSED", "Noodle - Closed Mondays",
    "Noodle - CLOSED FOR REMODEL", "ROADS CLOSED - city notice",
  ];

  for (const title of titles) {
    const url = "https://citypaper.example.net/noodle";
    assert.deepEqual(getLeadTopLinks({ evidence: evidenceOf(row("web", "web_research", "20", { summary: "S.", results: [{ title, url }] })) }).map((item) => item.url), [url], title);
  }
});

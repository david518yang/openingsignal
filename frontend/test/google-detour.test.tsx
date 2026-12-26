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

const SEARCH = "https://www.google.com/maps/search/?api=1&query=Noodle+Shop";

const REDIRECT = "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQ";

const SHORT = "https://share.google/abc123";

const ARTICLE = "https://gazette.example.org/new-noodle-shop";

const DETOUR = /google\.com\/maps\/search|vertexaisearch|share\.google|goo\.gl/;

const evidenceOf = (source: string, raw: RestaurantEvidenceRow["raw_data"]) => mergeEvidenceRows([
  { id: "row", restaurant_id: "lead", source, collected_at: "2026-12-10T00:00:00Z", raw_data: raw },
]);

const cardOf = (source: string, raw: RestaurantEvidenceRow["raw_data"]) => renderToStaticMarkup(
  <EvidenceFeed restaurant={{ id: "lead", name: "Noodle", evidence: evidenceOf(source, raw) } as Restaurant} />
);

const topUrls = (source: string, raw: RestaurantEvidenceRow["raw_data"]) =>
  getLeadTopLinks({ evidence: evidenceOf(source, raw) }, 4).map((link) => link.url);

test("a press row with a detour and the article address shows the article", () => {
  const press = { title: "Noodle shop signs lease", url: REDIRECT, source_url: SHORT, article_url: ARTICLE };
  assert.match(cardOf("press_coverage", press), /gazette\.example\.org\/new-noodle-shop/);
  assert.doesNotMatch(cardOf("press_coverage", press), DETOUR);
});

test("a press list drops the article that is only a detour and keeps the others", () => {
  const press = { articles: [{ title: "Search page", url: SEARCH }, { title: "Noodle shop signs lease", url: ARTICLE }] };
  const html = cardOf("press_coverage", press);
  assert.match(html, /gazette\.example\.org\/new-noodle-shop/);
  assert.doesNotMatch(html, /Search page/);
  assert.doesNotMatch(html, DETOUR);
});

test("a press row that is only a detour gives no link", () => {
  const press = { title: "Search page", url: SEARCH, source_url: SEARCH, article_url: SEARCH };
  assert.doesNotMatch(cardOf("press_coverage", press), DETOUR);
  assert.doesNotMatch(cardOf("press_coverage", press), /href=/);
});

test("a tenant directory row keeps its page and loses the detour in the website field", () => {
  const tenant = { tenant_name: "Noodle", source_url: "https://plaza.example.com/directory", website: "https://goo.gl/y2Mi3Q" };
  const saved = JSON.stringify(evidenceOf("retail_tenant_directory", tenant));
  assert.match(saved, /plaza\.example\.com\/directory/);
  assert.doesNotMatch(saved, DETOUR);
});

test("a web presence row keeps its real results", () => {
  const web = { results: [{ title: "Map", url: SEARCH }, { title: "Order", url: "https://order.example.com/noodle" }] };
  const saved = JSON.stringify(evidenceOf("web_presence", web));
  assert.match(saved, /order\.example\.com\/noodle/);
  assert.doesNotMatch(saved, DETOUR);
});

test("a web research row reaches its sources when every result is a detour", () => {
  const research = { summary: "Planned for spring.", results: [{ title: "Redirect", url: REDIRECT }], sources: [{ title: "Gazette", url: ARTICLE }] };
  assert.deepEqual(topUrls("web_research", research), [ARTICLE]);
  assert.match(cardOf("web_research", research), /Planned for spring/);
});

test("a row saved as a list is cleaned too, and a Google Maps place is no detour", () => {
  const place = "https://www.google.com/maps/place/Noodle/@40,-74,17z";
  const saved = JSON.stringify(evidenceOf("web_presence", [{ url: SHORT }, { url: place }]));
  assert.match(saved, /google\.com\/maps\/place\/Noodle/);
  assert.doesNotMatch(saved, DETOUR);
});

const PLACES = [
  "https://maps.app.goo.gl/v2vdCP",
  "https://goo.gl/maps/y2Mi3Q",
  "https://www.google.com/maps/search/?api=1&query=Noodle&query_place_id=ChIJabc123",
];

for (const place of PLACES) {
  test(`the link of one Maps place stays: ${place}`, () => {
    assert.ok(JSON.stringify(evidenceOf("google_maps", { found: true, url: place })).includes(place));

    const research = JSON.stringify(evidenceOf("web_research", { sources: [{ title: "Map", url: place }, { title: "Gazette", url: ARTICLE }] }));
    assert.ok(research.includes(place));
    assert.ok(research.includes(ARTICLE));
  });
}

test("a search with an empty place id, a bare goo.gl link and share.google are still detours", () => {
  const links = [`${SEARCH}&query_place_id=`, "https://goo.gl/y2Mi3Q", SHORT].map((url) => ({ title: "Search", url }));
  const saved = JSON.stringify(evidenceOf("web_research", { sources: [...links, { title: "Gazette", url: ARTICLE }] }));
  assert.doesNotMatch(saved, DETOUR);
  assert.ok(saved.includes(ARTICLE));
});

test("a reviewed row with only the share link of a Maps place gives no Website link", () => {
  assert.deepEqual(topUrls("web_research:manual_overlay", { summary: "Seen on the map.", url: PLACES[0] }), []);
});

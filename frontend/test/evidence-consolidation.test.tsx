import React from "react";
import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { buildEvidenceFeed, EvidenceFeed } from "../src/components/detail-panel/EvidenceFeed";
import type { Restaurant } from "../src/lib/api";

import { consolidationFixture } from "./fixtures/evidence-consolidation";

test("saved variants consolidate into one online section and one account with every post accessible", () => {
  const cards = buildEvidenceFeed(consolidationFixture);
  assert.equal(cards.filter((card) => card.type === "web_research").length, 1);
  assert.equal(cards.filter((card) => card.type === "instagram_analysis").length, 1);
  assert.equal(cards.filter((card) => ["website", "instagram", "web_presence", "instagram_community_feed"].includes(card.type)).length, 0);
  const html = renderToStaticMarkup(<EvidenceFeed restaurant={consolidationFixture} />);
  for (const text of ["More posts &amp; details", "Hiring now.", "Operator confirmed.", "Fall opening announced.", "The patio is under construction.", "Timeline details", "Website details"]) assert.ok(html.includes(text), text);
  assert.equal((html.match(/>Official website</g) || []).length, 1);
  assert.ok(html.includes("samplecafe.example/locations/la")); // distinct location page stays
});

test("legacy media remains visible alongside normalized media", () => {
  const restaurant = {...consolidationFixture, evidence: {media_feed: [
    {normalized: {cards: [{kind: "rss_article", source: {label: "News"}, posted_at: null, post_url: "https://news.example/one", title: "First article", caption: "First story", images: [], meta: {}, chips: []}]}},
    {article_title: "Legacy second article", article_url: "https://news.example/two", extraction: {key_excerpt: "Second story"}},
  ]}} as unknown as Restaurant;
  const cards = buildEvidenceFeed(restaurant);
  assert.equal(cards.filter((card) => card.type === "media_feed").length, 2);
});

test("undated official records are visible outside the timeline disclosure", () => {
  const restaurant = {...consolidationFixture, evidence: {ca_sos: {entity_name: "Undated LLC", status: "active"}}} as unknown as Restaurant;
  const html = renderToStaticMarkup(<EvidenceFeed restaurant={restaurant} />);
  assert.ok(html.includes("Undated LLC"));
  assert.ok(!html.includes("Timeline details"));
});

test("account profiles appear once across Instagram and web sources while other accounts remain", () => {
  const restaurant = {...consolidationFixture, instagram_handle: "cityfood", evidence: {
    ...(consolidationFixture.evidence as Record<string, unknown>),
    instagram_analysis: {handle: "cityfood", profile_url: "https://instagram.com/cityfood/", bio: "Local food discoveries"},
    instagram_community_feed: [],
    instagram: [{url: "https://instagram.com/cityfood/"}, {url: "https://instagram.com/samplecafe/"}],
  }} as unknown as Restaurant;
  const html = renderToStaticMarkup(<EvidenceFeed restaurant={restaurant} />);
  assert.equal((html.match(/href="https:\/\/www.instagram.com\/cityfood\/"/g) || []).length, 1);
  const web = buildEvidenceFeed(restaurant).find((card) => card.type === "web_research");
  assert.ok(web);
  const webHtml = renderToStaticMarkup(<>{web.render()}</>);
  assert.ok(!webHtml.includes("instagram.com/cityfood"));
  assert.ok(webHtml.includes("instagram.com/samplecafe"));
});

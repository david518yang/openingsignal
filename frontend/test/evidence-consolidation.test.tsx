import React from "react";
import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { buildEvidenceFeed, EvidenceFeed } from "../src/components/detail-panel/EvidenceFeed";
import type { Restaurant } from "../src/lib/api";

import { consolidationFixture } from "./fixtures/evidence-consolidation";

test("ND registry evidence shows registered agents with a working public lookup, without asserting ownership", () => {
  const raw = {
    source_portal: "nd_sos_firststop", entity_status: "Active", entity_name: "The Fly Rail LLC",
    entity_id: 426916, control_number: "0007528971", initial_filing_date: "2026-06-11",
    source_url: "https://firststop.sos.nd.gov/api/FilingDetail/business/426916/false",
    legal_entity_match: { reviewed_control_number: "0007528971", official_legal_name: "The Fly Rail LLC",
      municipal_source_url: "https://download.fargond.gov/0/august_2026.pdf", municipal_source_key: "fargo:reviewed" },
    contacts: [{ name: "RICHARD LEWIS", role: "registered_agent", source_label: "Registered Agent",
      source_value: "RICHARD LEWIS\n1531 UNIVERSITY DR S", entity_id: 426916, control_number: "0007528971",
      source_url: "https://firststop.sos.nd.gov/api/FilingDetail/business/426916/false" }],
  };
  const restaurant = { ...consolidationFixture, evidence: { business_entity: raw } } as unknown as Restaurant;
  const html = buildEvidenceFeed(restaurant).map((card) => renderToStaticMarkup(<>{card.render()}</>)).join("");
  assert.ok(html.includes("Registered agent:"), html || "No registry cards rendered");
  assert.ok(html.includes("RICHARD LEWIS"));
  assert.ok(html.includes("SOS record 0007528971"));
  assert.ok(html.includes('href="https://firststop.sos.nd.gov/search/business"'));
  assert.ok(!html.includes('href="https://firststop.sos.nd.gov/api/'));
  assert.ok(html.includes("ownership is not established by this role"));
});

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

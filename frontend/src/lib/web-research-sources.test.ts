import { test } from "node:test";
import assert from "node:assert/strict";
import { webResearchSourceRows } from "./web-research-sources";

test("a reviewed operator link renders its original URL and evidence text", () => {
  const link = { url: "https://www.birdiegsla.com/", title: "Birdie G’s — verified source review", snippet: "Fall 2026 at Fairmont Century Plaza", kind: "operator_site", relevance: { mentions_lead: true } };
  assert.deepEqual(webResearchSourceRows({ links: [link] }), [{ ...link, source_type: "Website" }]);
});

test("empty legacy arrays do not suppress reviewed links", () => {
  const link = { url: "https://coreyspizza.com/", title: "Opening date TBD" };
  assert.equal(webResearchSourceRows({ sources: [], results: [], links: [link] })[0].url, link.url);
});

test("withdrawn and unrelated links do not render", () => {
  assert.deepEqual(webResearchSourceRows({ links: [null, { revoked_at: "2026-09-11" }, { relevance: { mentions_lead: false } }] }), []);
});

test("existing source classifications and priority are preserved", () => {
  assert.deepEqual(webResearchSourceRows({ sources: [{ title: "Project", source_type: "project_broker_announcement" }], links: [{ title: "Other" }] }), [{ title: "Project", source_type: "project_broker_announcement" }]);
});

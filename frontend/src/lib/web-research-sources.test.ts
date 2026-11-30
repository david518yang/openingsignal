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

import { RETAIL_EVIDENCE_DETAIL_SELECT } from "@/lib/evidence-record";

test("lead_ops retail add-evidence items render as web research rows", () => {
  const rows = webResearchSourceRows({
    url: "https://ryleeandcru.com/",
    items: [
      { url: "https://ryleeandcru.com/", kind: "official", title: "Official website" },
      { url: "https://canopygreatpark.com/shop/rylee-cru", kind: "directory", title: "Canopy tenant page" },
    ],
  });

  assert.equal(rows.length, 2);
  assert.equal(rows[0].source_type, "Website");
});

test("retail evidence select only names columns retail_evidence_prod has", () => {
  // retail_evidence_prod has no event_* columns; asking for one fails the whole query.
  assert.doesNotMatch(RETAIL_EVIDENCE_DETAIL_SELECT, /event_/);
});

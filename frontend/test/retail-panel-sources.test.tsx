import React from "react";
import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { buildEvidenceFeed } from "../src/components/detail-panel/EvidenceFeed";
import {
  bucketForSource,
  departmentLabelForSource,
  isNonDisplaySource,
} from "../src/components/detail-panel/evidenceSourceBuckets";
import type { Restaurant } from "../src/lib/api";

// Shapes copied from retail_leads_prod payloads, 2026-11-18.
const lead = (evidence: Record<string, unknown>) =>
  ({ id: "r1", restaurant_name: "Wild Dove Boutique", address: "113 N El Camino Real", lead_kind: "retail", evidence }) as unknown as Restaurant;

const feedHtml = (evidence: Record<string, unknown>) =>
  buildEvidenceFeed(lead(evidence)).map((card) => renderToStaticMarkup(<>{card.render()}</>));

test("retail sources map to a named bucket, not the generic fallback", () => {
  assert.equal(bucketForSource("tx_tdlr_tabs"), "building_permit");
  assert.equal(departmentLabelForSource("tx_tdlr_tabs"), "Accessibility Review");
  assert.equal(bucketForSource("brand_store_locator"), "web_presence");
  assert.equal(bucketForSource("job_postings"), "web_presence");
  assert.ok(isNonDisplaySource("llm_enrichment_unverified"));
});

test("a manual overlay shows its quote once, however many items repeat it", () => {
  const quote = "ABC application 681203 (Type 20, original) PENDING with status date 15-Aug-2026.";

  const html = feedHtml({
    government_record: {
      url: "https://www.abc.ca.gov/licensing/license-lookup/single-license/?RPTTYPE=12&LICENSE=681203",
      quote,
      items: [
        { url: "https://www.abc.ca.gov/licensing/license-lookup/single-license/?RPTTYPE=12&LICENSE=681203", kind: "license", quote },
        { url: "https://www.abc.ca.gov/licensing/license-lookup/single-license/?RPTTYPE=12&LICENSE=419892", kind: "license", quote },
      ],
    },
  });

  assert.equal(html.filter((card) => card.includes("ABC application 681203")).length, 1, html.join("\n"));
});

test("a search-found Instagram post and a Serper Maps place get a card with a link", () => {
  const html = feedHtml({
    instagram_retail_resolved_serper: {
      handle: null,
      snippet: "Boutique Coming Soon ...",
      post_url: "https://www.instagram.com/reel/DVB58HBjx-J/",
    },
    serper_retail_places: { cid: "7147250678581636979", category: "Clothing store" },
  }).join("");

  assert.ok(html.includes("Boutique Coming Soon"), html);
  assert.ok(html.includes('href="https://www.instagram.com/reel/DVB58HBjx-J/"'), html);
  assert.ok(html.includes('href="https://maps.google.com/?cid=7147250678581636979"'), html);
});

test("a job posting names its real board and counts its postings", () => {
  const url = "https://www.glassdoor.com/job-listing/jv?jl=1010259755282";
  const html = feedHtml({ job_postings: { url, postings: [{ url }], found: true } }).join("");
  assert.ok(html.includes("1 job"), html);
  assert.ok(!html.includes("Culinary Agents"), html);
});

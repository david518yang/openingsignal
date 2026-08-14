import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { scrapedDetailRows } from "@/lib/scraped-details";

function keys(record: unknown, shown: string[] = []) {
  return scrapedDetailRows(record, shown, []).map((row) => row.key);
}

describe("scrapedDetailRows suppression", () => {
  test("keeps facts about the business", () => {
    assert.deepEqual(
      keys({ license_type: "47 - On-Sale General", premises_address: "19800 MacArthur Blvd" }),
      ["license_type", "premises_address"]
    );
  });

  test("drops the search pipeline's own worklog", () => {
    // Shape taken from a real web_presence row: the fields that made an
    // expanded card read as a scraper transcript.
    const record = {
      business_name: "Agave Grill & Bar",
      per_query: [{ query: "AGAVE GRILL & BAR Bakersfield", result_count: 2 }],
      search_metadata: { queries: ["AGAVE GRILL & BAR"], provider: "parallel_primary" },
      relevance_filtered: true,
      relevance_dropped: ["duplicate_url:visitbakersfield.com"],
      instagram_candidates: [{ url: "https://instagram.com/agave", confidence: "medium" }],
      rejected_website_candidates: [{ gate: "web_attribution_gate_v1" }],
      website_candidates: [{ url: "https://example.com" }],
      best_instagram_handle: "agave.grill.cantina",
      best_instagram_url: "https://instagram.com/agave.grill.cantina",
      recon: { checked: true },
      search_quality_score: 0.7,
      from_query: "general",
    };

    assert.deepEqual(keys(record), ["business_name"]);
  });

  test("drops scraped page markdown rather than printing markup", () => {
    const record = {
      title: "Agave Grill and Cantina - Visit Bakersfield",
      snippet: '[](https://www.visitbakersfield.com/) 95 ° 0 Saved * Home # Agave Grill',
      markdown_excerpt: "SIZZLE SHACK BURGERS | Order Fresh Smashed Burgers Today\n0\nCraving Burgers?",
      page_contents: "nav nav nav",
    };

    assert.deepEqual(keys(record), ["title"]);
  });

  test("drops provider and model bookkeeping", () => {
    const record = {
      status: "PENDING",
      llm_model: "deepseek-v4-flash",
      parser: "llamaparse",
      provider: "serper",
      match_type: "name_match",
      fallback_match: false,
      relevance_decision: { reason: "matches lead name" },
      _abc_relevance: { keep: true },
    };

    assert.deepEqual(keys(record), ["status"]);
  });

  test("still hides fields the card already rendered", () => {
    assert.deepEqual(keys({ status: "Issued", permit_number: "B26-0142" }, ["status"]), [
      "permit_number",
    ]);
  });
});

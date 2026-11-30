import assert from "node:assert/strict";
import { test } from "node:test";
import { instagramVerification } from "./instagram-verification";

test("search-only column metadata does not verify the restaurant's account", () => {
  const lead = {
    instagram_handle: "sourdoughandco_hb",
    instagram_handle_source: "instagram_handle_search",
    instagram_handle_confidence: 0.99,
    instagram_handle_verified_at: "2026-08-21T15:04:00Z",
    evidence: {
      instagram_handle_search: {
        handle: "sourdoughandco_hb",
        found: true,
        profile_verification: { confirmed: null, reason: "profile_empty" },
      },
    },
  };

  assert.equal(instagramVerification(lead).isVerified(lead.instagram_handle), false);
});

test("a populated handle without an explicit verification contract stays unverified", () => {
  for (const source of [undefined, null, "", "unknown", "instagram_handle_resolver", "press_extraction"]) {
    const lead = {
      instagram_handle: "testcafe",
      instagram_handle_source: source,
      instagram_handle_verified_at: "2026-10-23T12:00:00Z",
      instagram_handle_confidence: 1,
    };

    assert.equal(instagramVerification(lead).isVerified("testcafe"), false, String(source));
  }
});

test("explicit human and verified column contracts survive without optional timestamps", () => {
  for (const source of [
    "manual_synthesis_v1", "manual_instagram_review", "user_set",
    "instagram_analysis_brightdata", "instagram_handle_search_verified", "legacy_verified_instagram",
  ]) {
    assert.equal(instagramVerification({
      instagram_handle: "testcafe", instagram_handle_source: source,
    }).isVerified("@TestCafe"), true, source);
  }
});

test("positive official evidence can verify a weak column or an evidence-only account", () => {
  for (const column of [null, "testcafe"]) {
    for (const strength of ["street", "zip", "own_website", "link_in_bio_site", "link_in_bio_address", "link_in_bio_maps"]) {
      assert.equal(instagramVerification({
        instagram_handle: column,
        instagram_handle_source: "instagram_handle_search",
        evidence: { instagram_handle_search: { handle: "testcafe", match_strength: strength, resolver_verdict: true } },
      }).isVerified("testcafe"), true, `${column}:${strength}`);
    }
  }
});

test("missing, weak, rejected, or revoked evidence cannot certify a weak column", () => {
  for (const evidence of [
    { handle: "testcafe", resolver_verdict: true },
    { handle: "testcafe", match_strength: "city", resolver_verdict: true },
    { handle: "testcafe", match_strength: "own_website", resolver_verdict: false },
    { handle: "testcafe", match_strength: "own_website", found: false },
    { handle: "testcafe", match_strength: "own_website", revoked_at: "2026-10-23T12:00:00Z" },
  ]) {
    assert.equal(instagramVerification({
      instagram_handle: "testcafe", instagram_handle_source: "instagram_handle_search",
      evidence: { instagram_analysis: evidence },
    }).isVerified("testcafe"), false);
  }
});

test("a cleared source cannot regain verification from a stale column or evidence", () => {
  assert.equal(instagramVerification({
    instagram_handle: "testcafe", instagram_handle_source: "user_cleared",
    evidence: { instagram_analysis: { handle: "testcafe", match_strength: "own_website" } },
  }).isVerified("testcafe"), false);
});

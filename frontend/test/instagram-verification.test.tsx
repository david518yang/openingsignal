import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import type { Restaurant } from "@/lib/api";
import { EvidenceFeed } from "@/components/detail-panel/EvidenceFeed";

function restaurant(extra: Partial<Restaurant> = {}): Restaurant {
  return {
    id: "instagram-trust", restaurant_name: "Test Cafe", city: "Huntington Beach",
    instagram_handle: "testcafe", instagram_handle_source: "instagram_handle_search",
    instagram_handle_verified_at: "2026-08-21T15:04:00Z", photos: [], evidence: {}, ...extra,
  } as Restaurant;
}

test("a search-only column renders its social link as Unverified, not Official", () => {
  const html = renderToStaticMarkup(<EvidenceFeed restaurant={restaurant()} />);
  assert.match(html, /instagram\.com\/testcafe/);
  assert.match(html, /Unverified/);
  assert.doesNotMatch(html, />Official</);
});

test("an Instagram evidence card cannot promote a search-only column without proof", () => {
  const html = renderToStaticMarkup(<EvidenceFeed restaurant={restaurant({
    evidence: { instagram_analysis: { handle: "testcafe", profile_url: "https://instagram.com/testcafe/" } },
  })} />);

  assert.match(html, /@testcafe/);
  assert.match(html, /Unverified/);
  assert.doesNotMatch(html, /Not confirmed as|may belong to a different/i);
});

test("stored Instagram photos do not verify the search-only account gallery", () => {
  const html = renderToStaticMarkup(<EvidenceFeed restaurant={restaurant({
    photos: [{ id: "photo", public_url: "https://example.com/photo.jpg", source: "instagram" }],
  })} />);

  assert.match(html, /@testcafe/);
  assert.match(html, /Unverified/);
});

test("official evidence keeps an account Official even with a search-only column source", () => {
  const html = renderToStaticMarkup(<EvidenceFeed restaurant={restaurant({
    evidence: { instagram_handle_search: { handle: "testcafe", match_strength: "own_website", resolver_verdict: true } },
  })} />);

  assert.match(html, /instagram\.com\/testcafe/);
  assert.match(html, />Official</);
  assert.doesNotMatch(html, /Unverified/);
});

test("an explicit verified column contract keeps the existing Official presentation", () => {
  const html = renderToStaticMarkup(<EvidenceFeed restaurant={restaurant({
    instagram_handle_source: "manual_instagram_review",
  })} />);

  assert.match(html, />Official</);
  assert.doesNotMatch(html, /Unverified/);
});

import { test, describe } from "node:test";
import assert from "node:assert/strict";

import type { Restaurant } from "@/lib/api";
import { calculateSignalStrength } from "@/lib/signal-strength";

function instagramChip(overrides: Partial<Restaurant>) {
  const restaurant: Restaurant = { id: "test-lead", restaurant_name: "Lucky Cafe", ...overrides };
  const chip = calculateSignalStrength(restaurant).signals.find((signal) => signal.id === "instagram");

  assert.ok(chip, "instagram signal is always evaluated");

  return chip;
}

describe("evaluateInstagram — a bare row flag is not an Instagram profile", () => {
  test("signal_instagram=true with no handle shows no Instagram chip", () => {
    // Lucky Cafe (cd8ad73a-6491-459f-9a15-025e992c0f8e): a manual review
    // rejected its handle, leaving signal_instagram=true and no handle.
    const chip = instagramChip({ signal_instagram: true, instagram_handle: null });

    assert.equal(chip.present, false);
    assert.equal(chip.status, "Not found");
    assert.equal(chip.score, 0);
  });

  test("signal_instagram=true with a real handle still shows the profile", () => {
    const chip = instagramChip({
      signal_instagram: true,
      evidence: { web_presence: { social_media: { instagram: { handle: "luckycafe" } } } },
    });

    assert.equal(chip.present, true);
    assert.notEqual(chip.status, "Found");
  });

  test("a row instagram_handle still shows the profile without stored web_presence", () => {
    const chip = instagramChip({ signal_instagram: true, instagram_handle: "luckycafe" });

    assert.equal(chip.present, true);
    assert.equal(chip.status, "@luckycafe");
  });

  test("a community-feed mention still shows via @handle without the flag's help", () => {
    const chip = instagramChip({
      signal_instagram: true,
      evidence: {
        instagram_community_feed: [
          { source_handle: "eaterla", post_url: "https://www.instagram.com/p/abc123/" },
        ],
      },
    });

    assert.equal(chip.present, true);
    assert.equal(chip.status, "via @eaterla");
  });
});

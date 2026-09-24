import assert from "node:assert/strict";
import test from "node:test";
import {
  extractSocialHandle,
  normalizeInstagramHandle,
  profileUrlFromHandle,
  socialDisplayLabel,
} from "@/lib/social-links";

test("Instagram media IDs cannot become profile handles", () => {
  assert.equal(normalizeInstagramHandle("24130971983184799"), undefined);
  assert.equal(extractSocialHandle("instagram", "https://instagram.com/24130971983184799/"), undefined);
  assert.equal(profileUrlFromHandle("instagram", "24130971983184799"), undefined);
  assert.equal(socialDisplayLabel("instagram", "https://instagram.com/24130971983184799/"), "Instagram");
  assert.equal(normalizeInstagramHandle("@legends_lb"), "legends_lb");
});

import assert from "node:assert/strict";
import test from "node:test";
import {
  extractSocialHandle,
  normalizeInstagramHandle,
  profileUrlFromHandle,
  socialDisplayLabel,
} from "@/lib/social-links";

test("Instagram feature and popular archive paths never become an official account", () => {
  for (const handle of ["popular", "explore", "accounts", "p", "reel", "direct", "legal"]) {
    assert.equal(normalizeInstagramHandle(handle), undefined);
    assert.equal(profileUrlFromHandle("instagram", handle), undefined);
  }

  assert.equal(extractSocialHandle("instagram", "https://www.instagram.com/popular/japanese-pancakes-pasadena/"), undefined);
});

test("Instagram media IDs cannot become profile handles", () => {
  assert.equal(normalizeInstagramHandle("24130971983184799"), undefined);
  assert.equal(extractSocialHandle("instagram", "https://instagram.com/24130971983184799/"), undefined);
  assert.equal(profileUrlFromHandle("instagram", "24130971983184799"), undefined);
  assert.equal(socialDisplayLabel("instagram", "https://instagram.com/24130971983184799/"), "Instagram");
  assert.equal(normalizeInstagramHandle("@legends_lb"), "legends_lb");
});

test("Instagram names may start with an underscore, and app links name their account", () => {
  assert.equal(normalizeInstagramHandle("@_porcellinos"), "_porcellinos");
  assert.equal(extractSocialHandle("instagram", "https://www.instagram.com/_porcellinos/?hl=en"), "_porcellinos");
  assert.equal(extractSocialHandle("instagram", "https://instagram.com/_u/feverdream_chicago"), "feverdream_chicago");
  assert.equal(extractSocialHandle("instagram", "https://www.instagram.com/_u/"), undefined);
  assert.equal(normalizeInstagramHandle("_u"), undefined);
  assert.equal(normalizeInstagramHandle("___"), undefined);
});

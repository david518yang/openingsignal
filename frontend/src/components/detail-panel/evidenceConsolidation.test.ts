import { test } from "node:test";
import assert from "node:assert/strict";
import { claimInstagramLink, evidenceUrlKey, groupEvidenceSources, instagramLinkShown, instagramProfileKey, shownInstagram } from "@/components/detail-panel/evidenceConsolidation";
import type { InstagramEvidence } from "@/lib/instagram-evidence";

test("tracking variants share a source without merging different posts or records", () => {
  assert.equal(evidenceUrlKey("http://www.instagram.com/p/AbC/?igsh=tracking#photo"), evidenceUrlKey("https://instagram.com/p/AbC"));
  assert.notEqual(evidenceUrlKey("https://instagram.com/p/AbC"), evidenceUrlKey("https://instagram.com/p/abc"));
  assert.notEqual(evidenceUrlKey("https://city.gov/#/record/1"), evidenceUrlKey("https://city.gov/#/record/2"));
  assert.equal(evidenceUrlKey("https://m.instagram.com/reel/AbC/"), evidenceUrlKey("https://instagram.com/p/AbC/"));
  assert.notEqual(evidenceUrlKey("https://city.gov/record?id=1"), evidenceUrlKey("https://city.gov/record?id=2"));
  assert.notEqual(evidenceUrlKey("https://restaurant.com/locations/la"), evidenceUrlKey("https://restaurant.com/locations/sf"));
});

test("alternate extractions remain available and unlinked records stay distinct", () => {
  const cards = [
    { sourceUrl: "https://instagram.com/p/AbC", note: "Opening in May" },
    { sourceUrl: "https://www.instagram.com/p/AbC/?utm_source=feed", note: "Operator named" },
    { sourceUrl: "https://instagram.com/p/XyZ", note: "Another post" },
    { note: "Undated filing" },
    { note: "Another undated filing" },
  ];

  const groups = groupEvidenceSources(cards);
  assert.equal(groups.length, 4);
  assert.deepEqual(groups[0], cards.slice(0, 2));
  assert.equal(groups.flat().length, cards.length);
});

test("synthetic dated modification fragments group without erasing routing or distinct articles", () => {
  const article = "https://whatnow.com/denver/restaurants/los-dos-potrillos-bringing-mexican-restaurant-to-lovelands-centerra/";
  assert.equal(evidenceUrlKey(article), evidenceUrlKey(`${article}#modified-2026-10-01`));
  assert.notEqual(evidenceUrlKey(article), evidenceUrlKey(`${article}#owner-interview`));
  assert.notEqual(evidenceUrlKey(article), evidenceUrlKey("https://whatnow.com/denver/restaurants/second-report/"));
  assert.notEqual(evidenceUrlKey("https://city.gov/#/record/1"), evidenceUrlKey("https://city.gov/#/record/2"));
  assert.notEqual(evidenceUrlKey("https://city.gov/record?id=1"), evidenceUrlKey("https://city.gov/record?id=2"));
});

test("identical extractions collapse while different details survive", () => {
  const groups = groupEvidenceSources([
    { sourceUrl: "https://instagram.com/p/AbC", contentKey: "same caption" },
    { sourceUrl: "https://www.instagram.com/p/AbC/?igsh=abc", contentKey: "same caption" },
    { sourceUrl: "https://instagram.com/p/AbC", contentKey: "new operator detail" },
  ]);

  assert.equal(groups.length, 1);
  assert.equal(groups[0].length, 2);
});

test("an Instagram account or post is claimed once, whatever its URL spelling", () => {
  const card = { handle: "samplecafe", posts: [{ url: "https://www.instagram.com/p/AbC/" }] } as InstagramEvidence;
  const shown = shownInstagram([card]);
  assert.equal(claimInstagramLink("https://instagram.com/SampleCafe?igsh=x", shown), false);
  assert.equal(claimInstagramLink("https://m.instagram.com/reel/AbC/", shown), false);
  assert.equal(claimInstagramLink("https://instagram.com/chefowner/", shown), true);
  assert.equal(claimInstagramLink("https://www.instagram.com/chefowner", shown), false);
  assert.equal(claimInstagramLink("https://samplecafe.example", shown), true);
  assert.equal(instagramProfileKey("https://instagram.com/p/AbC/"), null);
});

test("checking a link does not claim it; links saved without a scheme still match", () => {
  const shown = shownInstagram([{ handle: "samplecafe", posts: [{ url: "https://www.instagram.com/p/AbC/" }] } as InstagramEvidence]);
  assert.equal(instagramLinkShown("instagram.com/samplecafe", shown), true);
  assert.equal(instagramLinkShown("www.instagram.com/p/AbC", shown), true);
  assert.equal(instagramLinkShown("https://instagram.com/chefowner", shown), false);
  assert.equal(instagramLinkShown("https://instagram.com/chefowner", shown), false);
  assert.equal(claimInstagramLink("instagram.com/_u/chefowner", shown), true);
  assert.equal(instagramLinkShown("https://instagram.com/chefowner/", shown), true);
});

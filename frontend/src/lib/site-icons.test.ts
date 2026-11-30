import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import { SITE_BRANDS, bundledSiteBrand, googleFaviconUrl, siteIconForHost } from "./site-icons";

test("every bundled mark exists under /public", () => {
  for (const brand of SITE_BRANDS) {
    assert.ok(existsSync(path.join(process.cwd(), "public", brand.src)), brand.src);
  }
});

test("platform subdomains get the platform mark", () => {
  const cases: Array<[string, string]> = [
    ["order.toasttab.com", "Toast"],
    ["toast.app", "Toast"],
    ["www.toasttab.com", "Toast"],
    ["fluffy.square.site", "Square"],
    ["squareup.com", "Square"],
    ["order.online", "DoorDash"],
    ["m.yelp.com", "Yelp"],
    ["ro.yelp.com", "Yelp"],
    ["maps.apple.com", "Apple Maps"],
    ["maps.google.com", "Google Maps"],
    ["www.google.com", "Google"],
    ["www.opentable.com", "OpenTable"],
    ["exploretock.com", "Tock"],
  ];

  for (const [host, label] of cases) {
    assert.equal(bundledSiteBrand(host)?.label, label, host);
  }
});

test("a host that only contains a brand name is not that brand", () => {
  assert.equal(bundledSiteBrand("notyelp.com"), null);
  assert.equal(bundledSiteBrand("toasttab.com.evil.net"), null);
  assert.equal(bundledSiteBrand("myorder.online"), null);
});

test("unknown sites fall back to their own favicon", () => {
  assert.equal(
    siteIconForHost("www.fluffyfluffy.com"),
    "https://www.google.com/s2/favicons?domain=fluffyfluffy.com&sz=32"
  );
  assert.equal(googleFaviconUrl("not a host"), null);
});

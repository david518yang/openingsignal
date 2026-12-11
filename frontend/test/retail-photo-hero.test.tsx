import React from "react";
import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { LeadPhotoHero } from "../src/components/detail-panel/LeadPhotoHero";
import { normalizeInstagramEvidence } from "../src/lib/instagram-evidence";
import type { LeadPhoto } from "../src/lib/api";

const src = "/api/retail-photos/30000000-0000-4000-8000-000000000004";

const photo = (rest: Partial<LeadPhoto>): LeadPhoto => ({
  id: "30000000-0000-4000-8000-000000000004",
  source: "web_presence",
  public_url: src,
  photo_type: "storefront",
  ...rest,
});

test("the hero renders a retail photo with a plain source label", () => {
  const html = renderToStaticMarkup(<LeadPhotoHero photos={[photo({})]} />);
  assert.ok(html.includes(`src="${src}"`));
  assert.match(html, /Website/);
  assert.match(html, /Storefront/);
  assert.match(
    renderToStaticMarkup(<LeadPhotoHero photos={[photo({ source: "press_coverage:manual_overlay", photo_type: "product" })]} />),
    /Press.*Product/
  );
});

test("a food photo still renders from our media host", () => {
  const food = "https://media.openingsignal.com/lead-photos/a.jpg";
  assert.ok(renderToStaticMarkup(<LeadPhotoHero photos={[photo({ public_url: food })]} />).includes(`src="${food}"`));
});

test("a saved retail Instagram photo pairs with its post", () => {
  const [ig] = normalizeInstagramEvidence(
    { handle: "x", post_url: "https://instagram.com/p/A/" },
    [{ id: "p", source_url: "https://instagram.com/p/A/", public_url: src }]
  );

  assert.deepEqual(ig.posts[0].images.map((image) => image.url), [src]);
});

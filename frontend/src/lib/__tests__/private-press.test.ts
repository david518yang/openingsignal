import assert from "node:assert/strict";
import { test } from "node:test";
import {
  dropPrivatePressPayload,
  isPrivatePressPayload,
  isPrivatePressUrl,
  stripPrivatePressAttribution,
} from "@/lib/private-press";

test("detects the NewOpeningsNYC Substack host and feed key", () => {
  assert.equal(
    isPrivatePressUrl("https://newopeningsnyc.substack.com/p/august-17-2026"),
    true
  );
  assert.equal(isPrivatePressUrl("https://whatnow.com/new-york/opening"), false);
  assert.equal(
    isPrivatePressPayload({
      feed_source: "newopeningsnyc_substack",
      article_url: "https://newopeningsnyc.substack.com/p/june-1-2026",
    }),
    true
  );
});

test("does not treat other Substack publishers as private press", () => {
  assert.equal(
    isPrivatePressPayload({
      feed_source: "eater_newsletter",
      article_url: "https://example.substack.com/p/1",
    }),
    false
  );
});

test("drops a private-press evidence payload entirely", () => {
  assert.equal(
    dropPrivatePressPayload({
      feed_source: "newopeningsnyc_substack",
      article_title: "August 17 watchlist",
    }),
    null
  );
});

test("strips Substack hits from mixed web-research results and keeps the rest", () => {
  const kept = dropPrivatePressPayload({
    results: [
      {
        url: "https://newopeningsnyc.substack.com/p/august-17-2026",
        title: "August 17 watchlist",
      },
      { url: "https://twigm.nyc", title: "Twigm" },
    ],
  });

  assert.deepEqual(kept, {
    results: [{ url: "https://twigm.nyc", title: "Twigm" }],
  });
});

test("strips the publisher sentence from a brief and keeps the facts", () => {
  const stripped = stripPrivatePressAttribution(
    "Twigm is preparing to open on Orchard Street. NewOpeningsNYC reports a September debut. A permit is on file."
  );

  assert.match(stripped, /Twigm is preparing to open/);
  assert.match(stripped, /permit is on file/i);
  assert.equal(/newopeningsnyc/i.test(stripped), false);
});

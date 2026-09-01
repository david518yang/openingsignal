import { test, describe } from "node:test";
import assert from "node:assert/strict";

import {
  resolveLeadInstagram,
  resolvedInstagramProfile,
  resolvedWebsiteUrl,
} from "@/lib/web-presence-resolved";

/**
 * Real prod payload shapes, sampled 2026-08-17 from restaurant_evidence_prod
 * (source=web_presence). 2,352 of 4,228 web_presence rows on visible leads
 * rendered no card; 381 of them carried an already-resolved
 * best_instagram_url or best_website_url the renderer never read.
 */

describe("resolvedWebsiteUrl", () => {
  test("best_website_url wins", () => {
    assert.equal(
      resolvedWebsiteUrl({
        best_website_url: "https://www.dirtybirdsbarandgrill.com/",
        website_candidates: [
          { url: "https://www.dirtybirdsbarandgrill.com/all-locations" },
        ],
      }),
      "https://www.dirtybirdsbarandgrill.com/"
    );
  });

  test("falls back to the first website candidate", () => {
    assert.equal(
      resolvedWebsiteUrl({
        website_candidates: [
          {
            url: "https://www.dirtybirdsbarandgrill.com/",
            title: "Dirty Birds Bar & Grill",
            from_query: "general",
            gate_method: "entity_match",
          },
        ],
      }),
      "https://www.dirtybirdsbarandgrill.com/"
    );
  });

  test("returns null when nothing is resolved", () => {
    assert.equal(resolvedWebsiteUrl({}), null);
    assert.equal(resolvedWebsiteUrl({ website_candidates: [] }), null);
    assert.equal(resolvedWebsiteUrl({ website_candidates: ["nope", null] }), null);
    assert.equal(resolvedWebsiteUrl({ best_website_url: "no-dot" }), null);
  });
});

describe("resolvedInstagramProfile", () => {
  test("best_instagram_url yields a canonical profile", () => {
    const profile = resolvedInstagramProfile({
      best_instagram_url: "https://www.instagram.com/adaptordiecafela/",
      best_instagram_handle: "adaptordiecafela",
    });
    assert.deepEqual(profile, {
      url: "https://www.instagram.com/adaptordiecafela/",
      handle: "@adaptordiecafela",
    });
  });

  test("falls back to instagram_candidates", () => {
    const profile = resolvedInstagramProfile({
      instagram_candidates: [
        {
          url: "https://www.instagram.com/adaptordiecafela/",
          handle: "adaptordiecafela",
          confidence: "medium",
          from_query: "website",
        },
      ],
    });
    assert.deepEqual(profile, {
      url: "https://www.instagram.com/adaptordiecafela/",
      handle: "@adaptordiecafela",
    });
  });

  test("social_urls_found with query params canonicalizes to the profile", () => {
    const profile = resolvedInstagramProfile({
      social_urls_found: ["https://www.instagram.com/penguinsfroyo/?hl=en"],
    });
    assert.deepEqual(profile, {
      url: "https://www.instagram.com/penguinsfroyo/",
      handle: "@penguinsfroyo",
    });
  });

  test("post/reel URLs never become the profile link", () => {
    assert.equal(
      resolvedInstagramProfile({
        best_instagram_url: "https://www.instagram.com/p/Cxyz123abc/",
      }),
      null
    );
    // ...unless a separate handle field rescues it.
    const rescued = resolvedInstagramProfile({
      instagram_candidates: [
        { url: "https://www.instagram.com/reel/Cxyz123abc/", handle: "@somecafe" },
      ],
    });
    assert.deepEqual(rescued, {
      url: "https://www.instagram.com/somecafe/",
      handle: "@somecafe",
    });
  });

  test("non-instagram hosts are rejected", () => {
    assert.equal(
      resolvedInstagramProfile({
        best_instagram_url: "https://www.facebook.com/somecafe/",
      }),
      null
    );
    assert.equal(resolvedInstagramProfile({}), null);
  });
});

describe("resolveLeadInstagram", () => {
  test("uses the restaurants_prod handle column", () => {
    const profile = resolveLeadInstagram({
      instagram_handle: "bodegabaratl",
      instagram_url: "https://www.instagram.com/bodegabaratl/",
    });
    assert.deepEqual(profile, {
      url: "https://www.instagram.com/bodegabaratl/",
      handle: "@bodegabaratl",
    });
  });

  test("falls back to web_presence when the handle column is missing", () => {
    const profile = resolveLeadInstagram({
      evidence: {
        web_presence: {
          best_instagram_url: "https://www.instagram.com/bodegabaratl/",
          best_instagram_handle: "bodegabaratl",
        },
      },
    });
    assert.equal(profile?.handle, "@bodegabaratl");
  });
});

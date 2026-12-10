import assert from "node:assert/strict";
import { test } from "node:test";
import {
  normalizeInstagramEvidence,
  instagramPostUrl,
  instagramHandle,
} from "./instagram-evidence";

test("Instagram archive and system handles are absent from evidence presentation", () => {
  for (const handle of ["popular", "direct", "legal", "about", "tv"]) assert.equal(instagramHandle(handle), null);
});

test("handle detection is not profile collection or analysis", () => {
  const [ig] = normalizeInstagramEvidence({
    instagram_handle: "@Restaurant",
    provider_post_count: 208,
  });

  assert.equal(ig.handle, "restaurant");
  assert.deepEqual(ig.capabilities, {
    profile: false,
    analysis: false,
    posts: false,
    savedImages: false,
  });
});

test("profile-only resolver payload keeps bio and counts without claiming analysis", () => {
  const [ig] = normalizeInstagramEvidence({
    instagram_handle: "restaurant",
    account: {
      biography: "Opening soon",
      followers: "28719",
      posts_count: 2740,
    },
    resolver_verdict: true,
  });

  assert.equal(ig.profile.bio, "Opening soon");
  assert.equal(ig.profile.followers, 28719);
  assert.equal(ig.capabilities.profile, true);
  assert.equal(ig.capabilities.analysis, false);
});

test("Ravine string summary and direct post link both survive; collected time is not posted time", () => {
  const [ig] = normalizeInstagramEvidence({
    handle: "theravineclub",
    summary: "Fall 2026 Echo Park sports bar/restaurant",
    post_url: "https://www.instagram.com/reel/Db90BUsRZkX/",
    collected_at: "2026-09-09T00:00:00Z",
  });

  assert.equal(ig.posts[0].summary, ig.analyses[0].text);
  assert.equal(ig.posts[0].postedAt, null);
  assert.equal(ig.analyses[0].date, null);
});

test("normalized profile does not hide a newer raw observation or gallery", () => {
  const [ig] = normalizeInstagramEvidence({
    handle: "eat.mieve",
    summary: "September opening",
    post_url: "https://www.instagram.com/p/NEW/",
    normalized: {
      computed_at: "2026-06-24",
      cards: [
        {
          kind: "ig_official",
          source: { handle: "@eat.mieve" },
          post_url: "https://www.instagram.com/eat.mieve/",
          caption: "Summer opening",
          meta: { followers: 36549 },
          images: [
            {
              src: "https://example.com/a.jpg",
              post_url: "https://www.instagram.com/p/OLD/",
            },
          ],
        },
      ],
    },
  });

  assert.deepEqual(
    ig.analyses.map((a) => a.text),
    ["September opening", "Summer opening"],
  );
  assert.equal(ig.analyses[1].date, "2026-06-24");
  assert.equal(ig.posts.length, 2);
  assert.equal(ig.posts[0].images.length, 0);
  assert.equal(ig.posts[1].images.length, 1);
});

test("deduplicates shortcode aliases and images; merges complementary fields", () => {
  const [ig] = normalizeInstagramEvidence({
    handle: "x",
    posts: [
      {
        post_url: "https://instagram.com/reel/ABC/?igsh=1",
        caption: "Hello",
        image_url: "https://example.com/a.jpg",
      },
      {
        url: "https://www.instagram.com/p/ABC/",
        date_posted: "2026-09-02",
        image_urls: ["https://example.com/a.jpg"],
      },
    ],
    coverage: {
      source_posts: [
        { post_url: "https://m.instagram.com/p/ABC/", summary: "Opening" },
      ],
    },
  });

  assert.equal(ig.posts.length, 1);
  assert.equal(ig.posts[0].images.length, 1);
  assert.equal(ig.posts[0].caption, "Hello");
  assert.equal(ig.posts[0].summary, "Opening");
  assert.equal(ig.posts[0].postedAt, "2026-09-02");
});

test("pairs saved lead photos only to known source posts, never by position", () => {
  const [ig] = normalizeInstagramEvidence(
    {
      handle: "x",
      post_url: "https://instagram.com/reel/A/",
      image_url: "https://example.com/right.jpg",
    },
    [
      {
        id: "wrong",
        source_url: "https://instagram.com/p/B/",
        public_url: "https://example.com/wrong.jpg",
      },
      {
        id: "right",
        source_url: "https://instagram.com/p/A/?x=1",
        public_url: "https://example.com/right.jpg",
      },
    ],
  );

  assert.equal(ig.posts[0].images.length, 1);
  assert.equal(ig.posts[0].images[0].url, "https://example.com/right.jpg");
  assert.equal(ig.capabilities.savedImages, true);
});

test("unknown handle never creates an account link or operator attribution", () => {
  const [ig] = normalizeInstagramEvidence({
    handle: "unknown",
    source_type: "operator_account",
    post_url: "https://instagram.com/p/A/",
  });

  assert.equal(ig.handle, null);
  assert.equal(ig.profileUrl, null);
  assert.equal(ig.relationship, "unspecified");
});

test("hides WhatsNewsFV evidence and empty numeric Instagram profiles", () => {
  assert.deepEqual(normalizeInstagramEvidence({
    source_handle: "whatsnewsfv",
    post_url: "https://instagram.com/p/ABC123/",
    caption: "Restaurant mentioned",
  }), []);
  assert.deepEqual(normalizeInstagramEvidence({
    handle: "24130971983184799",
    profile_url: "https://instagram.com/24130971983184799/",
    account: { handle: "24130971983184799" },
    summary: { opening_summary: "No opening information available.", confidence: 0 },
    normalized: { cards: [{ kind: "ig_official", caption: "No opening information available." }] },
  }), []);
});

test("rejected identity does not render stale normalized cards", () => {
  assert.deepEqual(
    normalizeInstagramEvidence({
      handle: "x",
      resolver_verdict: false,
      normalized: { cards: [{ kind: "ig_official", caption: "Old" }] },
    }),
    [],
  );
});

test("malformed fields, unsafe URLs and placeholders are ignored", () => {
  assert.deepEqual(
    normalizeInstagramEvidence({
      handle: "unknown",
      posts: [
        null,
        { url: "javascript:alert(1)" },
        { url: "https://instagram.com.evil.test/p/A/" },
      ],
      account: "oops",
      normalized: { cards: [null, 3] },
    }),
    [],
  );
  assert.equal(instagramPostUrl("https://user:pass@instagram.com/p/A/"), null);
});

test("all saved posts remain available beyond the old five-card cap", () => {
  const [ig] = normalizeInstagramEvidence({
    handle: "x",
    posts: Array.from({ length: 8 }, (_, i) => ({
      post_url: `https://instagram.com/p/A${i}/`,
      caption: `Post ${i}`,
    })),
  });

  assert.equal(ig.posts.length, 8);
});

test("merges repeated array accounts without joining different handles", () => {
  const rows = normalizeInstagramEvidence([
    {
      handle: "one",
      post_url: "https://instagram.com/reel/A/",
      summary: "Opening",
    },
    {
      handle: "one",
      posts: [
        { post_url: "https://instagram.com/p/A/", caption: "Full caption" },
      ],
    },
    { handle: "two", post_url: "https://instagram.com/p/B/" },
  ]);

  assert.equal(rows.length, 2);
  assert.equal(rows[0].posts.length, 1);
  assert.equal(rows[0].posts[0].caption, "Full caption");
});

test("retains every legacy stored-image alias", () => {
  for (const prefix of [
    "image",
    "stored_image",
    "storage_image",
    "supabase_image",
    "public_image",
    "image_public",
  ]) {
    const [ig] = normalizeInstagramEvidence({
      handle: "one",
      posts: [
        {
          post_url: "https://instagram.com/p/A/",
          [prefix + "_url"]: "https://example.com/a.jpg",
          [prefix + "_urls"]: [
            "https://example.com/a.jpg",
            "https://example.com/b.jpg",
          ],
        },
      ],
    });

    assert.equal(ig.posts[0].images.length, 2, prefix);
  }
});

test("all normalized accounts survive a mixed batch and aliases merge across storage lanes", () => {
  const cards = [
    { kind: "ig_community", source: { handle: "news" }, post_url: "https://instagram.com/reel/AbC/", caption: "Opening in fall" },
    { kind: "ig_official", source: { handle: "restaurant" }, post_url: "https://instagram.com/p/XyZ/", caption: "Hiring now" },
  ];

  const result = normalizeInstagramEvidence([
    { raw_data: JSON.stringify({ normalized: { version: 2, cards } }) },
    { record: { source_handle: "news", post_url: "https://www.instagram.com/p/AbC/?igsh=abc", summary: "Operator confirmed" } },
  ]);

  assert.equal(result.length, 2);
  assert.deepEqual(result.map((item) => item.handle), ["news", "restaurant"]);
  assert.equal(result[0].posts.length, 1);
  assert.equal(result[0].posts[0].caption, "Opening in fall");
  assert.equal(result[0].posts[0].summary, "Operator confirmed");
});

test("revoked or rejected envelopes cannot reappear through normalized cards", () => {
  const normalized = { cards: [
    {kind: "ig_official", source: {handle: "one"}},
    {kind: "ig_official", source: {handle: "two"}},
  ] };

  assert.deepEqual(normalizeInstagramEvidence({raw_data: {revoked_at: "2026-09-01", normalized}}), []);
  assert.deepEqual(normalizeInstagramEvidence({resolver_verdict: false, normalized}), []);
});

test("different saved observations of the same post remain available", () => {
  const result = normalizeInstagramEvidence([
    {handle: "cafe", post_url: "https://instagram.com/p/Same/", caption: "Opening in May"},
    {handle: "cafe", post_url: "https://instagram.com/reel/Same/", caption: "Now opening in June"},
  ]);

  assert.equal(result[0].posts.length, 1);
  assert.ok(result[0].analyses.some((item) => item.text === "Now opening in June"));
});

test("the normalized ig_post block gives the post date, caption, author and archived media", () => {
  const [ig] = normalizeInstagramEvidence({
    handle: "randysspammys",
    source_type: "operator_account",
    ig_post: {
      version: 1,
      shortcode: "Dgs0E7FEhWw",
      url: "https://www.instagram.com/p/Dgs0E7FEhWw/",
      account: { handle: "randysspammys", is_venue_account: true, full_name: "Randy's Spammys" },
      taken_at: "2026-12-08T20:00:02+00:00",
      caption: "IT'S OFFICIAL!!! RANDY'S SPAMMYS IS OPENING UP A SMALL BRICK AND MORTAR!!!",
      media: [
        { type: "image", archived_url: "https://media.openingsignal.com/lead-photos/a.jpg", original_url: "https://scontent.cdninstagram.com/a.jpg" },
        { type: "video", archived_url: null, original_url: "https://scontent.cdninstagram.com/b.jpg" },
      ],
    },
    posts: [{ post_url: "https://www.instagram.com/p/Dgs0E7FEhWw/", caption: "IT'S OFFICIAL!!! RANDY'S SPAMMYS IS OPENING UP A SMALL BRICK AND MORTAR!!!" }],
  });

  assert.equal(ig.posts.length, 1);
  const [post] = ig.posts;
  assert.equal(post.postedAt, "2026-12-08T20:00:02+00:00");
  assert.match(post.caption ?? "", /BRICK AND MORTAR/);
  assert.equal(post.author, "randysspammys");
  assert.equal(post.ownPost, true);
  assert.deepEqual(post.images.map((i) => [i.url, i.saved]), [
    ["https://media.openingsignal.com/lead-photos/a.jpg", true],
    ["https://scontent.cdninstagram.com/b.jpg", false],
  ]);
});

test("an ig_post by another account is kept with its real author", () => {
  const [ig] = normalizeInstagramEvidence({
    handle: "barmemento",
    ig_post: {
      url: "https://www.instagram.com/p/DQauJQrErhX/",
      account: { handle: "openmarket.la", is_venue_account: false },
      taken_at: "2025-10-30T03:00:00+00:00",
      caption: "@barmemento will be spinning vinyl",
    },
  });

  assert.equal(ig.handle, "barmemento");
  assert.equal(ig.posts[0].author, "openmarket.la");
  assert.equal(ig.posts[0].ownPost, false);
});

test("a malformed ig_post block is ignored, not trusted", () => {
  const [ig] = normalizeInstagramEvidence({ handle: "venue", ig_post: { url: 5, caption: "x" } });

  assert.equal(ig.posts.length, 0);
});

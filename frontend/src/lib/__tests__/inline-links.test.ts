import assert from "node:assert/strict";
import { test } from "node:test";

import { parseInlineLinks, splitTrailingPunctuation } from "@/lib/inline-links";

test("markdown links become anchors", () => {
  const parts = parseInlineLinks(
    "See the [Yelp listing](https://www.yelp.com/biz/x) for hours."
  );

  assert.deepEqual(parts, [
    "See the ",
    { anchor: "Yelp listing", href: "https://www.yelp.com/biz/x" },
    " for hours.",
  ]);
});

test("a bare URL becomes a link without changing its visible text", () => {
  // The One Nine Bar And Lounge shipped this shape to customers: the URL was
  // rendered as a dead string mid-sentence.
  const parts = parseInlineLinks(
    "Hand-verified open 2026-05-04: https://www.instagram.com/makennakoffee_np/"
  );

  assert.deepEqual(parts, [
    "Hand-verified open 2026-05-04: ",
    {
      anchor: "https://www.instagram.com/makennakoffee_np/",
      href: "https://www.instagram.com/makennakoffee_np/",
    },
  ]);
});

test("cited and uncited URLs keep document order", () => {
  const parts = parseInlineLinks(
    "Covered by [WTTW](https://www.wttw.com/a) and posting at https://instagram.com/burl."
  );

  assert.deepEqual(parts, [
    "Covered by ",
    { anchor: "WTTW", href: "https://www.wttw.com/a" },
    " and posting at ",
    { anchor: "https://instagram.com/burl", href: "https://instagram.com/burl" },
    ".",
  ]);
});

test("trailing sentence punctuation stays out of the href", () => {
  const parts = parseInlineLinks("Menu at https://example.com/menu, updated weekly.");
  assert.deepEqual(parts[1], {
    anchor: "https://example.com/menu",
    href: "https://example.com/menu",
  });
  assert.equal(parts[2], ",");
});

test("a scheme with no host is left as plain text", () => {
  // Prod carries a brief with the broken shape "[source](https://)".
  const parts = parseInlineLinks("Press coverage ([source](https://)) indicates a new cafe.");
  assert.ok(
    parts.every((p) => typeof p === "string"),
    `expected no anchors, got ${JSON.stringify(parts)}`
  );
  assert.equal(parts.join(""), "Press coverage ([source](https://)) indicates a new cafe.");
});

test("text with no links round-trips unchanged", () => {
  const text = "A Type 48 covers a full bar and carries no kitchen requirement.";
  assert.deepEqual(parseInlineLinks(text), [text]);
});

test("empty input yields no parts", () => {
  assert.deepEqual(parseInlineLinks(""), []);
});

test("parsing is stateless across calls", () => {
  // The module-level pattern is /g; exec() would otherwise resume mid-string.
  const text = "Go to https://example.com now.";
  assert.deepEqual(parseInlineLinks(text), parseInlineLinks(text));
});

test("a URL inside a markdown href is not double-linked", () => {
  const parts = parseInlineLinks("[Instagram profile](https://instagram.com/x)");
  assert.equal(parts.length, 1);
  assert.deepEqual(parts[0], {
    anchor: "Instagram profile",
    href: "https://instagram.com/x",
  });
});

test("splitTrailingPunctuation only trims the tail", () => {
  assert.deepEqual(splitTrailingPunctuation("https://a.co/b.c"), ["https://a.co/b.c", ""]);
  assert.deepEqual(splitTrailingPunctuation("https://a.co/b."), ["https://a.co/b", "."]);
  assert.deepEqual(splitTrailingPunctuation("https://a.co/b?!"), ["https://a.co/b", "?!"]);
});

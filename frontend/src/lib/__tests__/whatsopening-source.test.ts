import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  isWhatsOpeningPayload,
  isWhatsOpeningSourceValue,
  isWhatsOpeningUrl,
  rejectWhatsOpeningItems,
} from "@/lib/whatsopening-source";

describe("isWhatsOpeningSourceValue", () => {
  for (const value of [
    "whatsopening",
    "WhatsOpening",
    "whats_opening",
    "whats-opening",
    "What's Opening",
    "what’s opening",
    "whats opening",
    "media_feed:whatsopening",
    "press_coverage:whatsopening",
    "whatsopening_nyc",
    "What's Opening NYC",
  ]) {
    test(`matches ${JSON.stringify(value)}`, () => {
      assert.equal(isWhatsOpeningSourceValue(value), true);
    });
  }

  for (const value of [
    "whatnow",
    "whatnow_press",
    "media_feed:whatnow_nashville",
    "opening_signal",
    "opening_analysis",
    "opening_confirmation",
    "web_research",
    "press_coverage",
    "",
    null,
  ]) {
    test(`leaves ${JSON.stringify(value)} visible`, () => {
      assert.equal(isWhatsOpeningSourceValue(value), false);
    });
  }
});

describe("isWhatsOpeningUrl", () => {
  test("matches the What’s Opening host", () => {
    assert.equal(isWhatsOpeningUrl("https://whatsopening.com/austin/new-spot"), true);
    assert.equal(isWhatsOpeningUrl("https://www.whatsopening.com/"), true);
    assert.equal(isWhatsOpeningUrl("https://nyc.whatsopening.com/p/1"), true);
  });

  test("does not hide another publisher whose path mentions openings", () => {
    assert.equal(
      isWhatsOpeningUrl("https://eater.com/whats-opening-soon"),
      false
    );
    assert.equal(isWhatsOpeningUrl("https://whatnow.com/new-york/opening"), false);
  });
});

describe("isWhatsOpeningPayload", () => {
  test("matches a dedicated source row and a media-feed item", () => {
    assert.equal(isWhatsOpeningPayload({ feed_source: "whatsopening" }), true);
    assert.equal(
      isWhatsOpeningPayload({
        publication: "What's Opening",
        article_url: "https://whatsopening.com/p/1",
      }),
      true
    );
  });

  test("does not treat WhatNow or mixed press as What’s Opening", () => {
    assert.equal(
      isWhatsOpeningPayload({
        feed_source: "whatnow_la",
        article_url: "https://whatnow.com/los-angeles/x",
      }),
      false
    );
    assert.equal(
      isWhatsOpeningPayload([
        { feed_source: "whatsopening" },
        { feed_source: "eater" },
      ]),
      false
    );
  });
});

test("rejectWhatsOpeningItems keeps sibling sources", () => {
  assert.deepEqual(
    rejectWhatsOpeningItems([
      { feed_source: "whatsopening", title: "Hidden" },
      { feed_source: "eater", title: "Kept" },
    ]),
    [{ feed_source: "eater", title: "Kept" }]
  );
});

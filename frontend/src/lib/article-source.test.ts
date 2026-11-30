import { test, describe } from "node:test";
import assert from "node:assert/strict";

import {
  articleHostFromUrl,
  articleHref,
  articlePublicationName,
  articleSourceLabel,
  articleSourcePresentation,
  faviconUrlForArticle,
  isGenericArticleSourceLabel,
} from "@/lib/article-source";

const DO317 =
  "https://do317.com/indianapolis/new-restaurant-opening-in-fountain-square/?utm_source=share&utm_medium=email";

describe("isGenericArticleSourceLabel", () => {
  test("treats referred-url ingest slugs as generic", () => {
    for (const slug of [
      "web_article",
      "WEB Article",
      "Web article",
      "referred_url",
      "Referred URL",
      "press",
      "press_coverage",
      "media_feed",
    ]) {
      assert.equal(isGenericArticleSourceLabel(slug), true, slug);
    }
  });

  test("keeps real outlet names", () => {
    assert.equal(isGenericArticleSourceLabel("whatnow_nashville"), false);
    assert.equal(isGenericArticleSourceLabel("Eater LA"), false);
    assert.equal(isGenericArticleSourceLabel("do317.com"), false);
  });
});

describe("articleHostFromUrl", () => {
  test("strips scheme, www, path and tracking query", () => {
    assert.equal(articleHostFromUrl(DO317), "do317.com");
    assert.equal(articleHostFromUrl("https://www.do317.com/foo"), "do317.com");
    assert.equal(articleHostFromUrl("https://www.6amcity.com/indianapolis/x"), "6amcity.com");
    assert.equal(articleHostFromUrl("https://ibj.com/articles/x?utm_campaign=rss"), "ibj.com");
  });

  test("is empty rather than inventing a host", () => {
    assert.equal(articleHostFromUrl(null), "");
    assert.equal(articleHostFromUrl(""), "");
    assert.equal(articleHostFromUrl("not a url"), "");
    assert.equal(articleHostFromUrl("web_article"), "");
  });
});

describe("articleHref", () => {
  test("keeps a stored http(s) URL", () => {
    assert.equal(articleHref(DO317), new URL(DO317).href);
  });

  test("does not invent a link from a hostname or slug", () => {
    assert.equal(articleHref("do317.com"), null);
    assert.equal(articleHref("web_article"), null);
    assert.equal(articleHref(""), null);
    assert.equal(articleHref(null), null);
  });
});

describe("a referred-url Do317 row", () => {
  test("shows do317.com and a favicon, not WEB article", () => {
    const shown = articleSourcePresentation({
      url: DO317,
      feedSource: "web_article",
      source: "media_feed",
    });

    assert.equal(shown.label, "do317.com");
    assert.notEqual(shown.label.toLowerCase().includes("web"), true);
    assert.equal(shown.host, "do317.com");
    assert.equal(shown.href, new URL(DO317).href);
    assert.equal(
      shown.faviconSrc,
      "https://www.google.com/s2/favicons?domain=do317.com&sz=32"
    );
    assert.equal(faviconUrlForArticle(DO317), shown.faviconSrc);
  });

  test("leftover referred_url slugs also yield the host", () => {
    assert.equal(
      articleSourceLabel({
        url: "https://www.6amcity.com/indianapolis/opening",
        feedSource: "referred_url",
      }),
      "6amcity.com"
    );
  });

  test("without a URL, a hostname-shaped source is kept and no link is invented", () => {
    const shown = articleSourcePresentation({
      feedSource: "ibj.com",
      source: "web_article",
    });

    assert.equal(shown.label, "ibj.com");
    assert.equal(shown.href, null);
    assert.equal(shown.faviconSrc, null);
  });

  test("without a URL or host, the generic slug is not shown", () => {
    assert.equal(
      articleSourceLabel({ feedSource: "web_article", fallback: "" }),
      ""
    );
  });
});

describe("named outlets stay named", () => {
  test("a real RSS feed key is not replaced by its host", () => {
    assert.equal(
      articleSourceLabel({
        url: "https://whatnow.com/nashville/x",
        feedSource: "whatnow_nashville",
      }),
      "Whatnow Nashville"
    );
  });

  test("a publication name beats a generic slug", () => {
    assert.equal(
      articleSourceLabel({
        url: "https://www.eater.com/la/x",
        feedSource: "web_article",
        publication: "Eater LA",
      }),
      "Eater LA"
    );
  });

  test("publisher is the press_coverage alias of publication", () => {
    assert.equal(
      articlePublicationName("", "WISH-TV"),
      "WISH-TV"
    );
    assert.equal(
      articlePublicationName("IBJ (Indianapolis)", "press_coverage"),
      "IBJ"
    );
    assert.equal(articlePublicationName("", "press_coverage"), undefined);
    assert.equal(
      articleSourceLabel({
        url: "https://www.wishtv.com/news/x",
        publication: "",
        publisher: "WISH-TV",
        source: "press_coverage",
      }),
      "WISH-TV"
    );
  });

  test("a generic publisher falls back to the article host", () => {
    assert.equal(
      articleSourceLabel({
        url: "https://www.wishtv.com/news/x",
        publisher: "press_coverage",
        source: "press_coverage",
      }),
      "wishtv.com"
    );
    assert.equal(
      articleSourcePresentation({
        url: "https://www.ibj.com/articles/x",
        publisher: "press",
        fallback: "Press",
      }).label,
      "ibj.com"
    );
  });
});

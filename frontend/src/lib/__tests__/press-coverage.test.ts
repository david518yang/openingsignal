import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  collectPressArticles,
  isGovOpenDataPressUrl,
  presentPressArticles,
  pressArticleSummary,
  pressArticleTitle,
} from "@/lib/press-coverage";

const LEAD = "Kaen Teppan and Sushi";

const KAEN_COVERAGE = {
  articles: [
    {
      url: "https://bizwest.com/2026/01/15/kaen-teppan-and-sushi-longmont/",
      title: "Kaen Teppan and Sushi",
      article_title: "Kaen Teppan and Sushi to open in Longmont",
      outlet: "BizWest",
      summary: "Teppan restaurant replacing Old Chicago at 18005 Industrial Circle.",
    },
    {
      url: "https://www.timescall.com/2026/02/01/longmont-teppan/",
      title: "Kaen Teppan and Sushi",
      takeaway: "Liquor license 03-264008 issued to Table 18005 LLC ahead of opening.",
    },
    {
      url: "https://data.colorado.gov/resource/8q3a-xyz1.json",
      title: "Kaen Teppan and Sushi",
      note: "Liquor license JSON dump",
    },
  ],
};

describe("isGovOpenDataPressUrl", () => {
  test("drops data.colorado.gov and Socrata resource JSON", () => {
    assert.equal(
      isGovOpenDataPressUrl("https://data.colorado.gov/resource/8q3a-xyz1.json"),
      true
    );
    assert.equal(
      isGovOpenDataPressUrl("https://data.ny.gov/resource/abcd-efgh"),
      true
    );
    assert.equal(
      isGovOpenDataPressUrl("https://city.socrata.com/resource/abcd-efgh.json"),
      true
    );
  });

  test("keeps real press hosts, including .gov newsrooms", () => {
    assert.equal(isGovOpenDataPressUrl("https://www.timescall.com/food/kaen"), false);
    assert.equal(isGovOpenDataPressUrl("https://bizwest.com/2026/01/kaen"), false);
    assert.equal(
      isGovOpenDataPressUrl("https://www.colorado.gov/governor/news/restaurant-opens"),
      false
    );
  });
});

describe("pressArticleTitle", () => {
  test("prefers title, then article_title, and skips the restaurant name", () => {
    assert.equal(
      pressArticleTitle(
        { title: "Longmont teppan house set to open", article_title: "Other" },
        LEAD
      ),
      "Longmont teppan house set to open"
    );
    assert.equal(
      pressArticleTitle(
        { title: "Kaen Teppan and Sushi", article_title: "Kaen Teppan and Sushi to open in Longmont" },
        LEAD
      ),
      "Kaen Teppan and Sushi to open in Longmont"
    );
    assert.equal(
      pressArticleTitle({ title: "Kaen Teppan & Sushi", headline: "City issues liquor license" }, LEAD),
      "City issues liquor license"
    );
    assert.equal(pressArticleTitle({ title: LEAD }, LEAD), null);
  });
});

describe("pressArticleSummary", () => {
  test("reads summary, takeaway, note, then concept_summary", () => {
    assert.equal(pressArticleSummary({ summary: "One-liner" }), "One-liner");
    assert.equal(pressArticleSummary({ takeaway: "The point" }), "The point");
    assert.equal(pressArticleSummary({ note: "Agent note" }), "Agent note");
    assert.equal(
      pressArticleSummary({ concept_summary: "Structured extract" }),
      "Structured extract"
    );
    assert.equal(
      pressArticleSummary({ extraction: { key_excerpt: "From media_feed" } }),
      "From media_feed"
    );
  });
});

describe("collectPressArticles", () => {
  test("reads articles[] and a top-level url/title object", () => {
    assert.equal(collectPressArticles(KAEN_COVERAGE).length, 3);
    assert.equal(
      collectPressArticles({
        url: "https://www.ocregister.com/2026/04/02/3-new-spots/",
        title: "3 new Huntington Beach dining spots opening soon",
        summary: "Champagnes Kitchen expanding.",
      }).length,
      1
    );
  });

  test("flattens merged press_coverage arrays", () => {
    const rows = collectPressArticles([
      { url: "https://bizwest.com/a", article_title: "A" },
      { url: "https://timescall.com/b", title: "B" },
    ]);

    assert.equal(rows.length, 2);
  });
});

describe("presentPressArticles", () => {
  test("Kaen-shaped articles: real titles, takeaways, favicons, no liquor JSON", () => {
    const rows = presentPressArticles(KAEN_COVERAGE, LEAD);
    assert.equal(rows.length, 2);
    assert.equal(rows[0].title, "Kaen Teppan and Sushi to open in Longmont");
    assert.match(rows[0].summary ?? "", /Old Chicago/);
    assert.equal(rows[0].host, "bizwest.com");
    assert.ok(rows[0].faviconSrc?.includes("bizwest.com"));
    assert.equal(rows[1].title, "timescall.com");
    assert.match(rows[1].summary ?? "", /Liquor license/);
    assert.equal(
      rows.some((row) => (row.url ?? "").includes("data.colorado.gov")),
      false
    );
  });

  test("never titles a linked row with the restaurant name", () => {
    const rows = presentPressArticles(
      {
        articles: [
          { url: "https://bizwest.com/kaen", title: "Kaen Teppan and Sushi" },
        ],
      },
      LEAD
    );

    assert.equal(rows.length, 1);
    assert.notEqual(rows[0].title, LEAD);
    assert.equal(rows[0].title, "bizwest.com");
  });

  test("a Champagne's-style top-level url/title/summary object becomes one row", () => {
    const rows = presentPressArticles(
      {
        url: "https://www.ocregister.com/2026/04/02/3-new-huntington-beach-spots-opening-soon/",
        title: "3 new Huntington Beach dining spots opening soon",
        summary:
          "OC Register reported Champagnes Kitchen was expanding to Huntington Beach.",
        source_name: "Orange County Register",
        restaurant_name: "Champagnes Kitchen",
      },
      "Champagne’s Kitchen"
    );

    assert.equal(rows.length, 1);
    assert.equal(rows[0].title, "3 new Huntington Beach dining spots opening soon");
    assert.match(rows[0].summary ?? "", /Huntington Beach/);
    assert.equal(rows[0].publication, "Orange County Register");
    assert.ok(rows[0].faviconSrc?.includes("ocregister.com"));
  });

  test("uses a stored favicon and real headline from the backfill contract", () => {
    const rows = presentPressArticles(
      {
        articles: [
          {
            url: "https://bizwest.com/2026/01/15/kaen-teppan-longmont/",
            title: "Longmont teppan house set for Industrial Circle",
            summary: "Rebuild of the Old Chicago pad; liquor already issued.",
            favicon: "https://bizwest.com/favicon.ico",
            domain: "bizwest.com",
          },
        ],
      },
      LEAD
    );

    assert.equal(rows.length, 1);
    assert.equal(rows[0].title, "Longmont teppan house set for Industrial Circle");
    assert.equal(rows[0].faviconSrc, "https://bizwest.com/favicon.ico");
    assert.match(rows[0].summary ?? "", /Old Chicago/);
  });

  test("uses parent article_title/summary when a child row only has a url", () => {
    const rows = presentPressArticles(
      {
        article_title: "Longmont teppan house coming to Industrial Circle",
        summary: "Rebuild of the Old Chicago pad.",
        articles: [{ url: "https://bizwest.com/kaen", title: LEAD }],
      },
      LEAD
    );

    assert.equal(rows[0].title, "Longmont teppan house coming to Industrial Circle");
    assert.match(rows[0].summary ?? "", /Old Chicago/);
  });
});

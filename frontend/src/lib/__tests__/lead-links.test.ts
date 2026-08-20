import assert from "node:assert/strict";
import { test } from "node:test";
import { getLeadTopLinks } from "@/lib/lead-links";

test("ranks the resolved official site above kept search results", () => {
  const links = getLeadTopLinks({
    evidence: {
      web_research: {
        results: [
          { url: "https://whatnow.com/article", title: "Opening soon", relevance_score: 0.7 },
        ],
      },
      web_presence: { best_website_url: "https://pacificpearlcafe.com/" },
    },
  });

  assert.equal(links[0].domain, "pacificpearlcafe.com");
  assert.equal(links[1].domain, "whatnow.com");
});

test("drops links the panel already renders in their own components", () => {
  const links = getLeadTopLinks({
    evidence: {
      web_research: {
        results: [
          { url: "https://www.instagram.com/pacificpearlcafe", title: "Instagram" },
          { url: "https://www.google.com/maps/?cid=123", title: "Maps" },
          { url: "https://whatnow.com/article", title: "Preparing to Open" },
        ],
      },
    },
  });

  assert.deepEqual(
    links.map((link) => link.domain),
    ["whatnow.com"]
  );
});

test("keeps one link per domain", () => {
  const links = getLeadTopLinks({
    evidence: {
      web_research: {
        results: [
          { url: "https://irvinecompanyoffice.com/a", title: "Newport Gateway", relevance_score: 0.7 },
          { url: "https://irvinecompanyoffice.com/b", title: "Customer page", relevance_score: 0.6 },
        ],
      },
    },
  });

  assert.equal(links.length, 1);
});

test("falls back to the domain when the title carries no information", () => {
  const [link] = getLeadTopLinks({
    evidence: {
      web_research: { results: [{ url: "https://fluffyfluffy.com/", title: "Web page" }] },
    },
  });

  assert.equal(link.label, "fluffyfluffy.com");
});

test("attaches a bundled mark for recognizable brands only", () => {
  const links = getLeadTopLinks({
    evidence: {
      web_research: {
        results: [
          { url: "https://whatnow.com/article", title: "Opening", relevance_score: 0.9 },
          { url: "https://example-landlord.com/space", title: "Suite C10", relevance_score: 0.8 },
        ],
      },
    },
  });

  assert.equal(links[0].icon, "/icons/whatnow.png");
  assert.equal(links[1].icon, null);
});

test("ignores non-http urls", () => {
  const links = getLeadTopLinks({
    evidence: { web_research: { results: [{ url: "javascript:alert(1)", title: "bad" }] } },
  });

  assert.deepEqual(links, []);
});

test("drops NewOpeningsNYC Substack links from the top-link row", () => {
  const links = getLeadTopLinks({
    evidence: {
      web_research: {
        results: [
          {
            url: "https://newopeningsnyc.substack.com/p/august-17-2026",
            title: "August 17 watchlist",
            relevance_score: 0.99,
          },
          { url: "https://whatnow.com/article", title: "Opening soon", relevance_score: 0.7 },
        ],
      },
    },
  });

  assert.deepEqual(
    links.map((link) => link.domain),
    ["whatnow.com"]
  );
});

import assert from "node:assert/strict";
import { test } from "node:test";
import {
  applyMapsWebsiteToWebPresence,
  firstPartyWebsiteFromMapsRecord,
  getLeadTopLinks,
} from "@/lib/lead-links";

test("ranks a selected, accepted operator site above kept search results", () => {
  const links = getLeadTopLinks({
    evidence: {
      web_research: {
        results: [
          { url: "https://whatnow.com/article", title: "Opening soon", relevance_score: 0.7 },
        ],
      },
      web_presence: {
        best_website_url: "https://pacificpearlcafe.com/",
        results: [{
          url: "https://pacificpearlcafe.com/", kind: "operator_site", same_location: true,
          adjudication: { disposition: "public_evidence", may_supply_contacts: true },
        }],
      },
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

test("uses a bundled mark for known platforms and the site favicon otherwise", () => {
  const links = getLeadTopLinks({
    evidence: {
      web_research: {
        results: [
          { url: "https://whatnow.com/article", title: "Opening", relevance_score: 0.9 },
          { url: "https://example-landlord.com/space", title: "Suite C10", relevance_score: 0.8 },
          { url: "https://order.toasttab.com/online/fluffy", title: "Order online", relevance_score: 0.7 },
        ],
      },
    },
  });

  assert.equal(links[0].icon, "/icons/whatnow.png");
  assert.equal(
    links[1].icon,
    "https://www.google.com/s2/favicons?domain=example-landlord.com&sz=32"
  );
  assert.equal(links[2].icon, "/icons/sites/toast.png");
});

test("ignores non-http urls", () => {
  const links = getLeadTopLinks({
    evidence: { web_research: { results: [{ url: "javascript:alert(1)", title: "bad" }] } },
  });

  assert.deepEqual(links, []);
});

test("falls back to a verified Maps first-party website", () => {
  const links = getLeadTopLinks({
    evidence: {
      google_maps: {
        place_id: "ChIJexample",
        website: "https://first-party.example/",
      },
    },
  });

  assert.equal(links[0].domain, "first-party.example");
});

test("reads a nested Maps website url", () => {
  const url = firstPartyWebsiteFromMapsRecord({
    place_id: "ChIJexample",
    website: { url: "https://first-party.example/menu" },
  });

  assert.equal(url, "https://first-party.example/menu");
});

test("does not promote Maps directory websites as official", () => {
  const links = getLeadTopLinks({
    evidence: {
      google_maps: {
        place_id: "ChIJexample",
        website: "https://wanderlog.com/place/somewhere",
      },
    },
  });

  assert.deepEqual(links, []);

  assert.equal(
    firstPartyWebsiteFromMapsRecord({
      place_id: "ChIJexample",
      website_url: "https://www.loopnet.com/Listing/123",
    }),
    null
  );
});

test("an unverified Maps row is not a website source", () => {
  const links = getLeadTopLinks({
    evidence: {
      google_maps: { found: false, website: "https://first-party.example/" },
    },
  });

  assert.deepEqual(links, []);
});

test("does not promote a bare legacy official_website hint", () => {
  const links = getLeadTopLinks({
    evidence: {
      web_presence: { official_website: { url: "https://nested-official.example/" } },
    },
  });

  assert.deepEqual(links, []);
});

test("copies a verified Maps website onto web_presence.official_website", () => {
  const evidence = applyMapsWebsiteToWebPresence({
    google_maps: {
      place_id: "ChIJexample",
      website: "https://first-party.example/",
    },
  });

  const official = evidence?.web_presence as { official_website?: { url?: string } };
  assert.equal(official?.official_website?.url, "https://first-party.example/");
});

test("does not overwrite an existing official website with the Maps copy", () => {
  const evidence = applyMapsWebsiteToWebPresence({
    web_presence: { official_website: { url: "https://official.example/" } },
    google_maps: {
      place_id: "ChIJexample",
      website: "https://maps-copy.example/",
    },
  });

  const official = evidence?.web_presence as { official_website?: { url?: string } };
  assert.equal(official?.official_website?.url, "https://official.example/");
});

test("accepted web_presence official site still outranks the Maps website", () => {
  const links = getLeadTopLinks({
    evidence: {
      web_presence: {
        best_website_url: "https://official.example/",
        results: [{ url: "https://official.example/", kind: "operator_site", same_location: true,
          adjudication: { disposition: "public_evidence", may_supply_contacts: true } }],
      },
      google_maps: {
        place_id: "ChIJexample",
        website: "https://maps-copy.example/",
      },
    },
  });

  assert.equal(links[0].domain, "official.example");
});


test("does not call a stored Parma press candidate an official top link", () => {
  const links = getLeadTopLinks({
    evidence: {
      web_presence: {
        website_candidates: [{
          url: "https://www.palmbeachnow.com/parma-palm-beach-opening-fall-2026/",
          title: "Parma Palm Beach opening fall 2026",
          from_query: "general",
          gate_method: "city_distinctive_name",
        }],
      },
    },
  });

  assert.deepEqual(links, []);
});

test("does not use a rejected selected web presence URL to outrank Maps", () => {
  const links = getLeadTopLinks({
    evidence: {
      web_presence: {
        best_website_url: "https://wrong.example/",
        results: [{
          url: "https://wrong.example/", kind: "operator_site", same_location: true,
          rejected_reason: "foreign location",
          adjudication: { disposition: "public_evidence", may_supply_contacts: true },
        }],
      },
      google_maps: { place_id: "ChIJexample", website: "https://maps-copy.example/" },
    },
  });

  assert.deepEqual(links.map((link) => link.domain), ["maps-copy.example"]);
});

test("drops What’s Opening links from the detail-panel top-link row", () => {
  const links = getLeadTopLinks({
    evidence: {
      web_research: {
        results: [
          {
            url: "https://whatsopening.com/austin/new-spot",
            title: "What's Opening",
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

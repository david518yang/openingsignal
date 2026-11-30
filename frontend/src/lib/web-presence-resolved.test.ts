import { test, describe } from "node:test";
import assert from "node:assert/strict";

import {
  resolveLeadInstagram,
  resolveVerifiedLeadWebsite,
  resolveVerifiedLeadWebsites,
  resolvedInstagramProfile,
  resolvedWebsiteUrl,
  resolveWebsitePresentation,
  websitePresentationVetoed,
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

describe("resolveVerifiedLeadWebsite", () => {
  test("uses accepted same-location research for the ChopShop website", () => {
    assert.equal(
      resolveVerifiedLeadWebsite({
        evidence: {
          web_research: {
            found: true,
            best_website_url: "https://originalchopshop.com/locations/texas/memorialcity/",
            verdict: { same_location: true, customer_ready: true },
            results: [{
              url: "https://originalchopshop.com/locations/texas/memorialcity/",
              kind: "operator_site",
              same_location: true,
              adjudication: { disposition: "public_evidence", may_supply_contacts: true },
            }],
          },
        },
      }),
      "https://originalchopshop.com/locations/texas/memorialcity/",
    );
  });

  test("rejects unresolved, rejected, and foreign website records", () => {
    for (const web_research of [
      { found: false, best_website_url: "https://cafe.example/", verdict: { same_location: true } },
      { best_website_url: "https://cafe.example/", rejected_reason: "wrong location", verdict: { same_location: true } },
      { best_website_url: "https://cafe.example/", verdict: { same_location: false } },
      { best_website_url: "https://cafe.example/" },
      { best_website_url: "not-a-url", verdict: { same_location: true } },
    ]) {
      assert.equal(resolveVerifiedLeadWebsite({ evidence: { web_research } }), null);
    }
  });

  test("does not borrow same-location approval from a sibling article", () => {
    const selected = "https://wrong-cafe.example/";

    const acceptedArticle = {
      url: "https://local-news.example/chopshop-opening",
      same_location: true,
      adjudication: { disposition: "public_evidence", may_supply_contacts: true },
    };

    for (const selectedCandidate of [
      { url: selected, same_location: false, adjudication: { disposition: "public_evidence", may_supply_contacts: true } },
      { url: selected, same_location: true, rejected_reason: "foreign website", adjudication: { disposition: "public_evidence", may_supply_contacts: true } },
      { url: selected, same_location: true, adjudication: { disposition: "public_evidence", may_supply_contacts: false } },
    ]) {
      assert.equal(resolveVerifiedLeadWebsite({
        evidence: { web_research: {
          best_website_url: selected,
          verdict: { same_location: true, customer_ready: true },
          results: [acceptedArticle, selectedCandidate],
        } },
      }), null);
    }
  });

  test("recon must affirm the selected site and address", () => {
    for (const recon of [
      { has_website: "https://cafe.example/", is_same_location: false, address_confirmed: true },
      { has_website: "https://cafe.example/", is_same_location: true, address_confirmed: false },
    ]) {
      assert.equal(resolveVerifiedLeadWebsite({
        evidence: { web_presence: { best_website_url: "https://cafe.example/", verdict: { same_location: true }, recon } },
      }), null);
    }
  });

  test("a selected-domain rejection vetoes an otherwise positive recon", () => {
    assert.equal(resolveVerifiedLeadWebsite({
      evidence: { web_presence: {
        best_website_url: "https://cafe.example/",
        verdict: { same_location: true },
        recon: {
          has_website: "https://cafe.example/locations/main",
          is_same_location: true,
          address_confirmed: true,
        },
        website_candidates: [{
          url: "https://cafe.example/",
          same_location: true,
          rejected_reason: "foreign location",
          adjudication: { disposition: "public_evidence", may_supply_contacts: true },
        }],
      } },
    }), null);
  });

  test("does not promote a bare official_website field", () => {
    assert.equal(
      resolveVerifiedLeadWebsite({
        evidence: { web_presence: { official_website: { url: "https://directory.example/" }, is_same_location: true } },
      }),
      null,
    );
  });
});


describe("resolveWebsitePresentation", () => {
  test("keeps accepted Parma-style press evidence as an article, never official", () => {
    const presentation = resolveWebsitePresentation({
      best_website_url: "https://palmbeachnow.com/parma-opening",
      results: [{ url: "https://palmbeachnow.com/parma-opening", kind: "press", same_location: true,
        adjudication: { disposition: "public_evidence", may_supply_contacts: false } }],
    });

    assert.deepEqual(presentation, { url: "https://palmbeachnow.com/parma-opening", kind: "press", label: "Press article", maySupplyContacts: false });
  });

  test("keeps accepted Curry tourism evidence as a directory source", () => {
    const presentation = resolveWebsitePresentation({
      best_website_url: "https://visitcurry.example/dining/curry-house",
      website_candidates: [{ url: "https://visitcurry.example/dining/curry-house", kind: "tourism_listing", same_location: true,
        adjudication: { disposition: "public_evidence", may_supply_contacts: false } }],
    });

    assert.equal(presentation?.kind, "directory");
    assert.equal(presentation?.label, "Directory or tourism listing");
  });

  test("requires explicit operator-site verification for an official website", () => {
    const record = { best_website_url: "https://parmacafe.example/locations/palm-beach", results: [{
      url: "https://parmacafe.example/locations/palm-beach", kind: "operator_site", same_location: true,
      adjudication: { disposition: "public_evidence", may_supply_contacts: true },
    }] };

    assert.equal(resolveWebsitePresentation(record)?.kind, "official");
    assert.equal(resolveVerifiedLeadWebsite({ evidence: { web_research: record } }), "https://parmacafe.example/locations/palm-beach");
  });

  test("keeps the stored Curry & Grill directory-only recon off the website path", () => {
    // Prod source=web_presence, Curry & Grill Indian Cuisine, evidence
    // 528b18ad-b64d-4270-98e3-bd1ce25c16ae, reviewed 2026-09-22. The
    // Visit Shenandoah directory is operation evidence, not an operator URL.
    const record = {
      recon: {
        reasoning: "Review on Facebook and official Visit Shenandoah directory listing confirm restaurant is open and serving customers at this address.",
        has_website: null,
        is_same_location: true,
        address_confirmed: true,
      },
      maps_found: false,
      has_website: null,
      web_results_count: 2,
    };

    assert.equal(resolveWebsitePresentation(record), null);
    assert.equal(resolveVerifiedLeadWebsite({ evidence: { web_presence: record } }), null);
  });

  test("keeps the stored Parma press-candidate shape off the official path", () => {
    // Prod source=web_presence, Parma Palm Beach, reviewed 2026-09-22:
    // no scored best URL; the retained candidate is a palmbeachnow article
    // with no accepted-location adjudication.
    const record = {
      website_candidates: [{
        url: "https://www.palmbeachnow.com/parma-palm-beach-opening-fall-2026/",
        title: "Parma Palm Beach opening fall 2026",
        from_query: "general",
        gate_method: "city_distinctive_name",
      }],
    };

    assert.equal(resolveWebsitePresentation(record), null);
    assert.equal(resolveVerifiedLeadWebsite({ evidence: { web_presence: record } }), null);
  });

  test("vetoes an explicit nested verdict before Maps or contact authority", () => {
    const record = {
      best_website_url: "https://business.example/",
      verdict: { same_location: false, customer_ready: false },
      results: [{ url: "https://business.example/", kind: "operator_website", same_location: true,
        adjudication: { disposition: "public_evidence", may_supply_contacts: true } }],
    };

    assert.equal(websitePresentationVetoed(record), true);
    assert.equal(resolveWebsitePresentation(record), null);
    assert.equal(resolveVerifiedLeadWebsite({ evidence: { web_presence: record } }), null);
  });

  test("preserves meaningful query and hash identity while ignoring tracking parameters", () => {
    const base = {
      best_website_url: "https://operator.example/location?store=42&utm_source=search#menu",
      results: [{
        url: "https://operator.example/location?store=42&utm_campaign=launch#menu",
        kind: "operator_website", same_location: true,
        adjudication: { disposition: "public_evidence", may_supply_contacts: true },
      }],
    };

    assert.equal(resolveWebsitePresentation(base)?.kind, "official");
    assert.equal(resolveWebsitePresentation({ ...base, results: [{
      ...base.results[0], url: "https://operator.example/location?store=99#menu",
    }] }), null);
  });

  test("requires the selected location path, not another branch on the same operator site", () => {
    const record = {
      best_website_url: "https://operator.example/locations/palm-beach",
      results: [{
        url: "https://operator.example/locations/miami",
        kind: "operator_site",
        same_location: true,
        adjudication: { disposition: "public_evidence", may_supply_contacts: true },
      }],
    };

    assert.equal(resolveWebsitePresentation(record), null);
    assert.equal(resolveVerifiedLeadWebsite({ evidence: { web_presence: record } }), null);
  });

  test("does not treat homepage query or hash routes as a generic domain match", () => {
    for (const [selected, candidate] of [
      ["https://operator.example/?location=tampa", "https://operator.example/?location=miami"],
      ["https://operator.example/#/tampa", "https://operator.example/#/miami"],
    ]) {
      assert.equal(resolveWebsitePresentation({
        best_website_url: selected,
        results: [{ url: candidate, kind: "operator_website", same_location: true,
          adjudication: { disposition: "public_evidence", may_supply_contacts: true } }],
      }), null);
    }
  });

  test("requires explicit contact permission from the selected official candidate", () => {
    const record = {
      best_website_url: "https://business.example/",
      results: [{
        url: "https://business.example/", kind: "operator_site", same_location: true,
        adjudication: { disposition: "public_evidence" },
      }, {
        url: "https://business.example/coverage", kind: "press", same_location: true,
        adjudication: { disposition: "public_evidence", may_supply_contacts: true },
      }],
    };

    assert.deepEqual(resolveWebsitePresentation(record), {
      url: "https://business.example/", kind: "official", label: "Official website", maySupplyContacts: false,
    });
    assert.equal(resolveVerifiedLeadWebsite({ evidence: { web_presence: record } }), null);
  });

  test("an explicit selected official contact veto wins over a competing true value", () => {
    const record = {
      best_website_url: "https://business.example/",
      results: [{ url: "https://business.example/", kind: "operator_website", same_location: true,
        adjudication: { disposition: "public_evidence", may_supply_contacts: false } }, {
        url: "https://business.example/", kind: "operator_website", same_location: true,
        adjudication: { disposition: "public_evidence", may_supply_contacts: true } }],
    };

    assert.equal(resolveWebsitePresentation(record)?.maySupplyContacts, false);
    assert.equal(resolveVerifiedLeadWebsite({ evidence: { web_presence: record } }), null);
  });

  test("an explicit selected-domain rejection vetoes every presentation and Maps fallback", () => {
    const record = { best_website_url: "https://parmacafe.example/", results: [{
      url: "https://parmacafe.example/", kind: "operator_site", same_location: true, rejected_reason: "foreign location",
      adjudication: { disposition: "public_evidence", may_supply_contacts: true },
    }] };

    assert.equal(resolveWebsitePresentation(record), null);
    assert.equal(websitePresentationVetoed(record), true);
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
  test("does not show a numeric scraper ID as a profile", () => {
    assert.equal(resolveLeadInstagram({ instagram_handle: "24130971983184799" }), null);
    assert.equal(resolvedInstagramProfile({
      best_instagram_url: "https://instagram.com/24130971983184799/",
      best_instagram_handle: "24130971983184799",
    }), null);
  });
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


test("actual ChopShop and multi-domain Sweetwaters contact URLs are independently verified", () => {
 const candidate=(url:string,kind:string)=>({url,kind,source_type:kind === "other" ? "web" : undefined,same_location:true,adjudication:{disposition:"public_evidence",may_supply_contacts:true}});
 const chop={web_research:{best_website_url:"https://originalchopshop.com/locations/texas/memorialcity/",official_website:{url:"https://originalchopshop.com/locations/texas/memorialcity/"},results:[candidate("https://originalchopshop.com/locations/texas/memorialcity/","other")]}};
 const sweet={web_research:{best_website_url:"https://sweetwatersfl.com/",official_website:{url:"https://www.sweetwatersrestaurant.com/contact"},results:[candidate("https://www.sweetwatersrestaurant.com/contact","other"),candidate("https://sweetwatersfl.com/","operator_website")]}};
 assert.deepEqual(resolveVerifiedLeadWebsites({evidence:chop}),["https://originalchopshop.com/locations/texas/memorialcity/"]);
 assert.deepEqual(resolveVerifiedLeadWebsites({evidence:sweet}),["https://www.sweetwatersrestaurant.com/contact","https://sweetwatersfl.com/"]);
});

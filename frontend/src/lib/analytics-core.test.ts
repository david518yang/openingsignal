import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  aiAssistantSource,
  classifyOutboundHref,
  extractAttributionFromSearch,
  isNewsletterLanding,
  isOrganicGoogleLanding,
  isPaidGoogleLanding,
  restaurantIdFromPageUrl,
  shouldPersistEvent,
  toGa4EventName,
  toGa4Params,
} from "./analytics-core";

const NEWSLETTER_MAP_URL =
  "https://www.openingsignal.com/restaurantmap?id=f7e90bd9-c4ca-4cad-8a20-a409382ceb83&utm_source=newsletter&utm_medium=email&utm_campaign=weekly_digest";

describe("newsletter UTM attribution", () => {
  it("parses weekly digest restaurant deep links", () => {
    const url = new URL(NEWSLETTER_MAP_URL);
    const attribution = extractAttributionFromSearch(url.searchParams);

    assert.equal(attribution.utm_source, "newsletter");
    assert.equal(attribution.utm_medium, "email");
    assert.equal(attribution.utm_campaign, "weekly_digest");
    assert.equal(
      restaurantIdFromPageUrl(NEWSLETTER_MAP_URL),
      "f7e90bd9-c4ca-4cad-8a20-a409382ceb83"
    );
    assert.equal(isNewsletterLanding(attribution), true);
    assert.equal(isPaidGoogleLanding(attribution), false);
  });

  it("does not treat referral emails as newsletter landings", () => {
    assert.equal(
      isNewsletterLanding({
        utm_source: "referral",
        utm_medium: "email",
        utm_campaign: "referral_invite",
      }),
      false
    );
  });
});

describe("landing classifiers", () => {
  it("detects paid google and organic search", () => {
    assert.equal(
      isPaidGoogleLanding({ utm_source: "google", utm_medium: "cpc" }),
      true
    );
    assert.equal(
      isOrganicGoogleLanding({
        referrer: "https://www.google.com/search?q=openingsignal",
      }),
      true
    );
    assert.equal(
      isOrganicGoogleLanding({
        utm_source: "google",
        utm_medium: "cpc",
        referrer: "https://www.google.com/",
      }),
      false
    );
  });
});

describe("event mapping", () => {
  it("maps Mixpanel names to GA4 snake_case", () => {
    assert.equal(toGa4EventName("Lead Viewed"), "lead_viewed");
    assert.equal(
      toGa4EventName("Newsletter App Link Opened"),
      "newsletter_app_link_opened"
    );
  });

  it("copies UTM fields onto GA4 campaign params", () => {
    const params = toGa4Params({
      utm_source: "newsletter",
      utm_medium: "email",
      utm_campaign: "weekly_digest",
      restaurant_id: "abc",
    });

    assert.equal(params.source, "newsletter");
    assert.equal(params.medium, "email");
    assert.equal(params.campaign, "weekly_digest");
    assert.equal(params.restaurant_id, "abc");
  });

  it("persists all page views and key engagement events", () => {
    assert.equal(shouldPersistEvent("Lead Viewed"), true);
    assert.equal(shouldPersistEvent("Outbound Link Clicked"), true);
    assert.equal(shouldPersistEvent("Page Viewed"), true);
    assert.equal(
      shouldPersistEvent("Page Viewed", { utm_source: "newsletter" }),
      true
    );
  });
});

describe("outbound link classification", () => {
  const origin = "https://www.openingsignal.com";

  it("skips same-origin navigation", () => {
    const result = classifyOutboundHref(
      "https://www.openingsignal.com/pricing",
      origin
    );

    assert.equal(result?.track, false);
  });

  it("classifies social, maps, phone, and email", () => {
    assert.equal(
      classifyOutboundHref("https://www.instagram.com/pacificpearl", origin)
        ?.kind,
      "social"
    );
    assert.equal(
      classifyOutboundHref("https://maps.google.com/?q=Los+Angeles", origin)
        ?.kind,
      "maps"
    );
    assert.equal(classifyOutboundHref("tel:3105550100", origin)?.kind, "phone");
    assert.equal(
      classifyOutboundHref("mailto:chef@example.com", origin)?.kind,
      "email"
    );
  });
});

describe("AI assistant landing attribution", () => {
  it("reads ChatGPT's utm_source tag", () => {
    assert.equal(aiAssistantSource({ utm_source: "chatgpt.com" }), "chatgpt");
  });

  it("reads assistant referrers", () => {
    assert.equal(aiAssistantSource({ referrer: "https://www.perplexity.ai/search/abc" }), "perplexity");
    assert.equal(aiAssistantSource({ referrer: "https://gemini.google.com/app" }), "gemini");
    assert.equal(aiAssistantSource({ referrer: "https://claude.ai/chat/1" }), "claude");
  });

  it("ignores search engines and look-alike hosts", () => {
    assert.equal(aiAssistantSource({ referrer: "https://www.google.com/search?q=x" }), null);
    assert.equal(aiAssistantSource({ referrer: "https://chatgpt.com.evil.example/" }), null);
    assert.equal(aiAssistantSource({ utm_source: "newsletter" }), null);
    assert.equal(aiAssistantSource({}), null);
  });
});

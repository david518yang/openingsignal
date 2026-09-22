import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { TooltipProvider } from "../src/components/ui/tooltip";
import { RestaurantCardCompact } from "../src/components/RestaurantCardCompact";
import { DetailPanelContacts } from "../src/components/detail-panel/DetailPanelContacts";
import type { Restaurant } from "../src/lib/api";

// Several legacy client components still use the classic JSX runtime. The app
// bundler supplies it; mirror that environment for this SSR contract fixture.
(globalThis as { React?: typeof React }).React = React;

const router = { back() {}, forward() {}, refresh() {}, push() {}, replace() {}, prefetch() {} };
const phone = {
  number: "3466592059",
  source: "official_website",
  source_url: "https://originalchopshop.com/locations/texas/memorialcity/",
  source_title: "Original ChopShop Memorial City",
  attribution_sources: [{
    url: "https://originalchopshop.com/locations/texas/memorialcity/",
    label: "Original ChopShop Memorial City",
  }],
};
const restaurant: Restaurant = {
  id: "chopshop-fixture",
  restaurant_name: "CHOPSHOP MEMORIAL CITY",
  phone_numbers: [phone],
  verified_website_url: "https://originalchopshop.com/",
  evidence: {
    web_research: {
      found: true,
      best_website_url: "https://originalchopshop.com/locations/texas/memorialcity/",
      official_website: { url: "https://originalchopshop.com/locations/texas/memorialcity/" },
      verdict: { same_location: true, customer_ready: true },
      results: [{
        url: "https://originalchopshop.com/locations/texas/memorialcity/",
        kind: "other",
        source_type: "web",
        same_location: true,
        adjudication: { disposition: "public_evidence", may_supply_contacts: true },
      }],
    },
  },
};
function wrap(child: React.ReactNode) {
  return renderToStaticMarkup(
    <AppRouterContext.Provider value={router}>
      <TooltipProvider>{child}</TooltipProvider>
    </AppRouterContext.Provider>,
  );
}

test("list and detail both call a verified same-domain website a website channel", () => {
  const card = wrap(<RestaurantCardCompact restaurant={restaurant} />);
  const detail = wrap(<DetailPanelContacts restaurant={restaurant} allPeople={[]} userContactEnrichments={new Map()} contactEnrichmentTier="pro" />);
  assert.match(card, /Number from website/);
  assert.match(detail, /Number from website/);
  assert.match(detail, /originalchopshop\.com/);
});

test("directory provenance still wins over a matching website label", () => {
  const directory = {
    ...restaurant,
    phone_numbers: [{
      number: "9175017567",
      source_url: "https://business.glaaacc.org/list/member/love-notes-1160",
      source_title: "Official website",
    }],
    verified_website_url: "https://business.glaaacc.org/",
  };
  assert.match(wrap(<RestaurantCardCompact restaurant={directory} />), /Number from directory/);
  assert.match(wrap(<DetailPanelContacts restaurant={directory} allPeople={[]} userContactEnrichments={new Map()} contactEnrichmentTier="pro" />), /Number from directory/);
});


test("official_website channel aliases need the selected accepted operator URL", () => {
  const rejected = {
    ...restaurant,
    verified_website_url: null,
    evidence: { web_research: {
      ...(restaurant.evidence as { web_research: Record<string, unknown> }).web_research,
      results: [{
        url: "https://originalchopshop.com/locations/texas/memorialcity/",
        source_type: "operator_website",
        same_location: false,
        adjudication: { disposition: "rejected", may_supply_contacts: false },
      }],
    } },
  };
  const card = wrap(<RestaurantCardCompact restaurant={rejected} />);
  const detail = wrap(<DetailPanelContacts restaurant={rejected} allPeople={[]} userContactEnrichments={new Map()} contactEnrichmentTier="pro" />);
  assert.match(card, /Number listed in source/);
  assert.match(detail, /Number listed in source/);
  assert.doesNotMatch(card, /Number from website/);
  assert.doesNotMatch(detail, /Number from website/);
});

test("Sweetwaters verified business phone outranks filing and rejected sites do not", () => {
  const sweet: Restaurant = {
    id: "sweetwaters", restaurant_name: "Sweetwaters", phone_numbers: [
      {number:"7145550100", source:"health_plan_check", source_url:"https://permit.example/714", contact_type:"filing contact"},
      {number:"9542317777", source:"official_website", source_url:"https://www.sweetwatersrestaurant.com/contact"},
    ], evidence: { web_research: { best_website_url:"https://sweetwatersfl.com/", official_website:{url:"https://www.sweetwatersrestaurant.com/contact"}, results:[
      {url:"https://www.sweetwatersrestaurant.com/contact", kind:"other", source_type:"web", same_location:true, adjudication:{disposition:"public_evidence",may_supply_contacts:true}},
      {url:"https://sweetwatersfl.com/", kind:"operator_website", same_location:true, adjudication:{disposition:"public_evidence",may_supply_contacts:true}},
    ] } },
  };
  const card = wrap(<RestaurantCardCompact restaurant={sweet} />);
  const detail = wrap(<DetailPanelContacts restaurant={sweet} allPeople={[]} userContactEnrichments={new Map()} contactEnrichmentTier="pro" />);
  assert.match(card, /\(954\) 231-7777/);
  assert.match(detail, /Number from website/);
  const rejected = {...sweet, evidence:{web_research:{...(sweet.evidence as {web_research:Record<string,unknown>}).web_research, results:[{url:"https://www.sweetwatersrestaurant.com/contact",same_location:false,adjudication:{disposition:"rejected",may_supply_contacts:false}}]}}};
  assert.doesNotMatch(wrap(<RestaurantCardCompact restaurant={rejected} />), /\(954\) 231-7777/);
});

test("external and uncertain channels cannot displace a verified business number", () => {
  const restaurant: Restaurant = {
    id: "external-veto", restaurant_name: "External veto", phone_numbers: [
      { number: "3125550100", source_url: "https://operator.example/contact", contact_type: "business phone" },
      { number: "3125550199", source_url: "https://operator.example/contact", contact_type: "contractor" },
      { number: "3125550188", source_url: "https://operator.example/contact", contact_type: "inferred operator" },
    ],
    evidence: { web_research: { official_website: { url: "https://operator.example/contact" }, results: [{
      url: "https://operator.example/contact", kind: "other", source_type: "web", same_location: true,
      adjudication: { disposition: "public_evidence", may_supply_contacts: true },
    }] } },
  };
  const card = wrap(<RestaurantCardCompact restaurant={restaurant} />);
  assert.match(card, /\(312\) 555-0100/);
  assert.doesNotMatch(card, /\(312\) 555-0199|\(312\) 555-0188/);
});

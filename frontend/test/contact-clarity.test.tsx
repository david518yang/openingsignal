import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { DetailPanelContacts } from "../src/components/detail-panel/DetailPanelContacts";
import type { Restaurant } from "../src/lib/api";
import type { Person } from "../src/components/detail-panel/helpers";
import { normalizePhoneNumbers, normalizeEmails } from "../src/lib/restaurant-contacts";

function render(phone_numbers: unknown[], people: Person[] = []) {
  const restaurant = {id: "contact-fixture", restaurant_name: "Love Notes Coffee & Wine", phone_numbers, people} as Restaurant;

  return renderToStaticMarkup(<AppRouterContext.Provider value={{back(){},forward(){},refresh(){},push(){},replace(){},prefetch(){}}}>
    <DetailPanelContacts restaurant={restaurant} allPeople={people} userContactEnrichments={new Map()} contactEnrichmentTier="pro" />
  </AppRouterContext.Provider>);
}

test("directory number has usable provenance without an unknown-role label", () => {
  const html = render([{number:"9175017567", source_url:"https://business.glaaacc.org/list/member/love-notes-1160", source_title:"Love Notes Coffee, LLC dba Love Notes Coffee & Wine"}]);
  // One caption: the plain source word, linked to the directory page itself.
  assert.match(html, /Phone<span[^>]*> · Source: <a href="https:\/\/business.glaaacc.org\/list\/member\/love-notes-1160"[^>]*>(?:<img[^>]*>)?business\.glaaacc\.org<\/a>/);
  assert.equal((html.match(/love-notes-1160/g) || []).length, 1, "the directory page is cited once");
  assert.match(html, /tel:\+19175017567/);
  assert.doesNotMatch(html, /Contact type unknown|Owner not yet identified|323.*292/);
  assert.doesNotMatch(html, /Contact available/);
  assert.doesNotMatch(html, /Business contact/);
});

test("a Florida licensee channel keeps its filing scope in the summary and row", () => {
  const html = render([{number: "8135057619", contact_type: "licensee", source: "health_permit:fl_state_dbpr_new_food_establishment", source_url: "https://www2.myfloridalicense.com/sto/file_download/extracts/newfood.csv"}]);
  assert.match(html, /Filing contact/);
  assert.match(html, /Licensee phone/);
  assert.doesNotMatch(html, /Business contact|Owner phone/);
});

test("a contractor company remains visible without becoming a person or owner", () => {
  const html = render(normalizePhoneNumbers([{number:"3525143163", company_name:"Beechwood Contracting, Inc.", contact_type:"contractor", source_title:"Jupiter permit", source_url:"https://city.gov/permit/26-097307"}]));
  assert.match(html, /Beechwood Contracting, Inc\./);
  assert.match(html, /Contractor/);
  assert.doesNotMatch(html, /Operator relationship not confirmed/);
  assert.match(html, /https:\/\/city.gov\/permit\/26-097307/);
  assert.doesNotMatch(html, /Person source:|>Enrich</);
  const email = normalizeEmails([{address:"eric@beechwoodbuilt.com",company_name:"Beechwood Contracting, Inc."}])[0];
  assert.equal(email.company_name, "Beechwood Contracting, Inc.");
  assert.ok(!email.person_name);
});

test("specific operator roles render before clearly qualified project contacts", () => {
  const html = render([{number:"2125550100", role:"city planner", source:"permit", source_url:"https://city.gov/permit/10"}], [
    {name:"Pat Planner", role:"city planner", attribution_sources:[{label:"City permit",url:"https://city.gov/permit/10"}]},
    {name:"Montrese Chandler", role:"founder", attribution_sources:[{label:"WhatNow LA",url:"https://whatnow.com/story"}]},
    {name:"Jo Member", role:"managing_member", attribution_sources:[{label:"Business filing",url:"https://state.gov/filing"}]},
  ]);

  assert.ok(html.indexOf("Montrese Chandler") < html.indexOf("Pat Planner"));
  assert.match(html, /Founder/);
  assert.match(html, /Managing member/);
  assert.match(html, /City planner/);
  assert.doesNotMatch(html, /Operator relationship not confirmed/);
  assert.match(html, /Project &amp; filing contacts/);
  assert.match(html, /Source: <a href="https:\/\/whatnow.com\/story"/);
  assert.equal((html.match(/whatnow\.com\/story/g) || []).length, 1, "one article is cited once per card");
});

test("display changes do not reveal another user's provider lookup", () => {
  const html = render([], [{name:"Private Person",role:"owner",phone:"2125550199",email:"private@example.com",retrieved_at:"2026-09-20",sources:["searchbug"]}]);
  assert.doesNotMatch(html, /2125550199|private@example.com/);
  assert.match(html, /Enrich/);
});


test("a named permit phone and its source appear once on the person card", () => {
  const source_url = "https://city.gov/permit/42";
  const phone = {number:"5127731527", person_name:"Tsehay Muhe", contact_type:"contractor", source_url, source_title:"Austin permit"};
  const person = {name:"Tsehay Muhe", role:"General Contractor / Applicant", phone_numbers:[phone], attribution_sources:[{label:"Austin permit",url:source_url}]};
  const html = render([phone], [person]);
  assert.equal((html.match(/href="tel:\+15127731527"/g)||[]).length, 1);
  assert.doesNotMatch(html, /Operator relationship not confirmed/);
  assert.doesNotMatch(html, /Source unavailable/);
});

test("distinct business provenance is retained and paid-only person channels cannot hide public channels", () => {
  const phone = {number:"5127731527", person_name:"Tsehay Muhe", source_url:"https://city.gov/permit/42",source_title:"Permit"};
  const person = {name:"Tsehay Muhe", role:"contractor",phone_numbers:[{...phone,source_url:"https://city.gov/permit/43"}]};
  assert.equal((render([phone],[person]).match(/href="tel:\+15127731527"/g)||[]).length,2);
  assert.equal((render([phone],[{...person,phone_numbers:[phone],sources:["searchbug"],retrieved_at:"2026-09-20"}]).match(/href="tel:\+15127731527"/g)||[]).length,1);
});

test("organization contacts render provenance without person enrichment while human contacts retain Enrich", () => {
  const organization = render([], [{
    name: "Picchi Boka Restaurant Group",
    role: "operator",
    entity_type: "organization",
    contact_name_quality: "organization",
    attribution_sources: [{ label: "City permit", url: "https://city.gov/permit/123" }],
  }]);

  assert.match(organization, /aria-label="Organization contact"/);
  assert.match(organization, /Picchi Boka Restaurant Group/);
  assert.match(organization, /Organization/);
  assert.match(organization, /Source: <a href="https:\/\/city.gov\/permit\/123"/);
  assert.doesNotMatch(organization, />Enrich</);

  const person = render([], [{
    name: "Maya Chen",
    role: "owner",
    attribution_sources: [{ label: "State license", url: "https://state.gov/license/456" }],
  }]);

  assert.match(person, /aria-label="Person contact"/);
  assert.match(person, /Source: <a href="https:\/\/state.gov\/license\/456"/);
  assert.match(person, />Enrich</);
});

test("a filing with no owner and no contact still says so under Contacts", () => {
  // The Loco Lemon (c77ce626): business-license filing, no people, no phone or email.
  const restaurant = {id: "loco-lemon", restaurant_name: "THE LOCO LEMON", latest_official_filing_date: "2025-12-01", phone_numbers: [], emails: [], people: [], evidence: {business_license: {}}} as unknown as Restaurant;

  const html = renderToStaticMarkup(<AppRouterContext.Provider value={{back(){},forward(){},refresh(){},push(){},replace(){},prefetch(){}}}>
    <DetailPanelContacts restaurant={restaurant} allPeople={[]} userContactEnrichments={new Map()} contactEnrichmentTier="pro" />
  </AppRouterContext.Provider>);

  assert.match(html, /Contacts<\/h3>/);
  assert.match(html, /No contact yet/);
});

test("a filing owner without a record link is listed, never called missing", () => {
  // CHOROK (75ee8ef7): LA City business license names a sole proprietor, no detail URL.
  const owner = {name: "RUTH JANG", role: "Owner (sole proprietor)", source: "business_license:la_city_naics"};
  const restaurant = {id: "chorok", restaurant_name: "CHOROK", latest_official_filing_date: "2025-11-04", phone_numbers: [], emails: [], people: [owner]} as unknown as Restaurant;

  const html = renderToStaticMarkup(<AppRouterContext.Provider value={{back(){},forward(){},refresh(){},push(){},replace(){},prefetch(){}}}>
    <DetailPanelContacts restaurant={restaurant} allPeople={[owner as Person]} userContactEnrichments={new Map()} contactEnrichmentTier="pro" />
  </AppRouterContext.Provider>);

  // The owner's card names her; it carries the source the dropped "Owner listed" line had.
  assert.doesNotMatch(html, /Owner listed:/);
  assert.match(html, /RUTH JANG/);
  assert.match(html, /Source: Business filing/);
  assert.doesNotMatch(html, /not found in filing/);
});

test("an identified owner's phone reads as the owner's, with its source", () => {
  const phone = {number: "7145550123", person_name: "Maria Garcia", source: "ca_sos"};
  const owner = {name: "Maria Garcia", role: "owner", source: "ca_sos", source_url: "https://bizfileonline.sos.ca.gov/search/business/1", phone_numbers: [phone]};
  const html = render([phone], [owner as Person]);
  // The owner card already names her and its role line says Owner, so neither the
  // "Owner identified" line nor an "Owner phone" caption repeats it.
  assert.doesNotMatch(html, /Owner identified:/);
  assert.doesNotMatch(html, /Owner phone/);
  assert.match(html, /555-0123/);
  assert.match(html, /Source: <span>CA Secretary of State<\/span>(?!<span[^>]*>\(no record link)/);
  assert.equal((html.match(/Secretary of State/g) || []).length, 1, "the card cites the filing once");
});

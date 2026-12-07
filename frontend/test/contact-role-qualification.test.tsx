import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { DetailPanelContacts } from "../src/components/detail-panel/DetailPanelContacts";
import type { Restaurant } from "../src/lib/api";
import { contactQuality, leadContactStatus } from "../src/lib/contact-quality";
import { collectNormalizedPersonContacts } from "../src/lib/person-contacts";
import { hubspotContactFields } from "../src/lib/hubspot/fields";
import { contactCompanyPayload } from "../src/lib/hubspot/core";
import { leadPayload } from "../src/lib/salesforce/core";

const historical = {
  name: "Kevin Warden",
  role: "Founder, president and owner in2016 launch reporting (brand/group scope; location ownership not implied)",
  role_verified: false,
  notes: "Publicly reported role as stated by the cited source. Historical dates retained; no direct personal phone/email inferred.",
  source_quote: "Launch report labels Kevin Warden founder/president and owner; current ownership not independently confirmed.",
  source: "web_research",
  source_url: "https://www.qsrmagazine.com/news/new-austin-concept-serves-feel-good-fast-food/",
};

function render(people: unknown[]) {
  const restaurant = { id: "role-proof", restaurant_name: "Flyrite Chicken", people } as Restaurant;

  return renderToStaticMarkup(<AppRouterContext.Provider value={{back(){},forward(){},refresh(){},push(){},replace(){},prefetch(){}}}>
    <DetailPanelContacts restaurant={restaurant} allPeople={collectNormalizedPersonContacts({people})} userContactEnrichments={new Map()} contactEnrichmentTier="pro" />
  </AppRouterContext.Provider>);
}

test("historical brand owner stays visible without current location ownership or invented channels", () => {
  const lead = {restaurant_name: "Flyrite Chicken", people: [historical]};
  const quality = contactQuality(lead);
  assert.equal(quality.hasContact, true);
  assert.equal(quality.ownerIdentified, false);
  assert.equal(quality.owner, null);
  assert.doesNotMatch(leadContactStatus(quality).text, /Owner identified|Owner listed/);
  const html = render(lead.people);
  assert.match(html, /Kevin Warden/);
  assert.match(html, /in2016 launch reporting \(brand\/group scope; location ownership not implied\)/);
  assert.doesNotMatch(html, /Owner identified:|Owner listed:/);
  const contacts = contactCompanyPayload(lead).contacts;
  assert.equal(contacts.length, 1);
  assert.notEqual(contacts[0].jobtitle, "Owner");
  assert.match(contacts[0].jobtitle, /historical|unverified|unconfirmed/i);
  assert.match(contacts[0].openingsignal_contact_sources, /in2016.*location ownership not implied/);
  assert.equal(contacts[0].email, undefined);
  assert.equal(contacts[0].phone, undefined);
  assert.equal(leadPayload(lead).Owner_Name__c, undefined);
  assert.match(leadPayload(lead).Description, /Kevin Warden.*location ownership not implied/);
});

test("explicit role verification and scope survive normalization and same-name merges", () => {
  for (const qualification of [{role_verified:false}, {role_scope:"brand"}, {location_scope:"brand_group"}, {notes:"Current ownership not independently confirmed"}]) {
    const person = {...historical, role:"Owner", notes:undefined, source_quote:undefined, role_verified:undefined, ...qualification};
    const people = collectNormalizedPersonContacts({people:[person, {name:person.name, role:"Owner", source_url:person.source_url}]});
    assert.equal(contactQuality({people}).ownerIdentified, false, JSON.stringify(qualification));
    assert.match(render(people), /Listed as: Owner|Brand-level role/);
    assert.notEqual(contactCompanyPayload({restaurant_name:"Flyrite Chicken",people}).contacts[0]?.jobtitle, "Owner");
  }
});

test("a verified owner remains identified and exported as owner", () => {
  const person = {name:"Maria Garcia",role:"Owner",role_verified:true,source_url:"https://city.gov/license/123",source:"business_license"};
  assert.equal(contactQuality({people:[person]}).ownerIdentified, true);
  // The owner's own card shows her as Owner; no lead-level line repeats it.
  assert.match(render([person]), /Maria Garcia[\s\S]*>Owner</);
  assert.equal(contactCompanyPayload({restaurant_name:"Verified restaurant",people:[person]}).contacts[0].jobtitle,"Owner");
});


test("qualification never admits filing agents or held project contacts to CRM", () => {
  for (const role of ["Former registered agent", "Unverified applicant", "Historical contractor", "Held owner"]) {
    assert.equal(hubspotContactFields({restaurant_name:"Example",people:[{...historical,role}]}).people.length, 0, role);
  }
});

test("old publication dates alone do not negate an explicitly verified current owner", () => {
  const person = {name:"Maria Garcia",role:"Current owner since 2016",role_verified:true,source_url:"https://city.gov/license/2016",source:"business_license"};
  assert.equal(contactQuality({people:[person]}).ownerIdentified,true);
  assert.equal(contactCompanyPayload({restaurant_name:"Example",people:[person]}).contacts[0].jobtitle,"Owner");
});

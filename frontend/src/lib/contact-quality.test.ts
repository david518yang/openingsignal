import { collectNormalizedPersonContacts } from "@/lib/person-contacts";
import assert from "node:assert/strict";
import test from "node:test";
import { contactQuality, leadContactStatus } from "@/lib/contact-quality";
import { normalizePhoneNumbers, normalizeEmails } from "@/lib/restaurant-contacts";
test("official owner filter excludes property owners, contractors and unnamed records", () => {
  for (const role of ["property_owner", "contractor", "registered_agent", "applicant"]) assert.equal(contactQuality({people:[{name:"Maria Garcia", role, sources:["business_license"]}]}).ownerFromFiling,false);
  assert.equal(contactQuality({people:[{name:"Maria Garcia", role:"owner", sources:["business_license"], source_url:"https://state.example/license/1"}]}).ownerFromFiling,true);
  assert.equal(contactQuality({people:[{name:"Maria Garcia", role:"owner", sources:["website"]}]}).ownerFromFiling,false);
});
test("channel role is preserved through list normalization and remains honest when unknown", () => {
 const phone = normalizePhoneNumbers([{number:"4155551212",contact_type:"business",role:"business",source:"google_maps"}]);
 assert.equal(contactQuality({phone_numbers:phone}).label,"Business contact only");
 assert.equal(normalizeEmails([{address:"a@example.com",role:"contractor"}])[0].role,"contractor");
 assert.equal(contactQuality({phone_numbers:["4155551212"]}).label,"Number · source not recorded");
 assert.equal(contactQuality({}).label,"No direct contact yet");
});

test("detail summary recognizes sourced founders without claiming ownership or personal channels", () => {
 const people=["Sean", "Andreanna"].map(name=>({name,role:"Co-founder",is_outreach_contact:true,source_url:"https://www.eatwildroots.com/about-1"}));
 for(const phone_numbers of [[],[{number:"4243781015",role:"Business phone",contact_type:"business"}]]) {
   const quality=contactQuality({people,phone_numbers});
   assert.equal(quality.ownerIdentified,false);
   assert.equal(leadContactStatus(quality).text,"Named contact identified");
 }
 assert.equal(leadContactStatus(contactQuality({people:[{...people[0],is_outreach_contact:false}]})).text,"No direct contact yet");
 assert.equal(leadContactStatus(contactQuality({people:[{...people[0],source_url:null}]})).text,"No direct contact yet");
});

test("owner-from-filing never borrows another record's filing source", () => {
 assert.equal(contactQuality({people:[{name:"Maria Garcia",role:"owner",sources:["website"]},{name:"Maria Garcia",role:"contact",sources:["business_license"]}]}).ownerFromFiling,false);
 assert.equal(contactQuality({people:[{name:"Sample Holdings LLC",role:"owner",sources:["business_license"]}]}).ownerFromFiling,false);
});

test("legacy person source_url remains a name proof for repaired owners", () => {
 const [p]=collectNormalizedPersonContacts({people:[{name:"Sara Clay",role:"Owner",source:"press_coverage",source_url:"https://dougcodrop.com/story"}]});
 assert.ok(p.attribution_sources?.some(s=>s.url==="https://dougcodrop.com/story"));
 assert.equal(contactQuality({people:[p]}).ownerFromFiling,false);
});

test("role labels never turn companies or placeholders into identified people", () => {
 for (const name of ["Sample Holdings LLC", "To Be Determined - TBD", "Unknown Person"]) {
   assert.doesNotMatch(contactQuality({people:[{name,role:"managing_member",sources:["business_license"]}]}).label, /identified/i);
 }
 assert.equal(contactQuality({people:[{name:"Maria Garcia",role:"managing_member",sources:["business_license"]}]}).label, "Named contact identified");
});

test("organization-only contacts are not presented as named owners", () => {
  assert.equal(
    contactQuality({ people: [{ name: "Picchi Boka Restaurant Group", role: "operator", entity_type: "organization" }] }).label,
    "Operator organization identified"
  );
  assert.equal(
    contactQuality({ people: [{ name: "Maya Chen", role: "owner" }] }).label,
    "Owner listed · source needed"
  );
});

test("development partners and landlords are project contacts, not restaurant owners", () => {
  for (const role of ["Development partner (Verified Hospitality)", "Development partner (Lost Herd Enterprises)", "Property owner / landlord", "Project partner"]) {
    const person = {name:"Walter Long", role, source:"press_coverage", source_url:"https://austin.culturemap.com/story"};
    const normalized = collectNormalizedPersonContacts({people:[person]});
    const summary = contactQuality({people:normalized});
    assert.equal(summary.ownerIdentified, false);
    assert.equal(summary.ownerFromFiling, false);
    assert.equal(summary.label, "Project or filing contact");
    assert.ok(normalized[0].attribution_sources?.some(source => source.url === person.source_url));
  }
  for (const role of ["Owner", "Co-owner", "Owner / operator"]) {
    assert.equal(contactQuality({people:[{name:"Maya Chen",role, source_url:"https://example.com/team"}]}).ownerIdentified,true);
  }
  for (const role of ["Founder", "Operating partner"]) {
    assert.equal(contactQuality({people:[{name:"Maya Chen",role}]}).ownerIdentified,false);
  }
});

test("attributed founders, chefs, and non-owner partners are named contacts, not owners", () => {
  for (const [name, role] of [
    ["Kaspar Basse", "Founder, Joe & The Juice"],
    ["Sam Diaz", "Chef, YARD Bodega at MAD Arts"],
    ["Avery Park", "Operating partner"],
  ]) {
    const summary = contactQuality({ people: [{
      name,
      role,
      source_url: "https://example.com/exact-location",
      source: "official_website",
    }] });
    assert.equal(summary.ownerIdentified, false);
    assert.equal(summary.ownerFromFiling, false);
    assert.equal(summary.label, "Named contact identified");
  }
});

test("exact ownership remains owner identified", () => {
  const summary = contactQuality({ people: [{
    name: "Maya Chen", role: "Owner / operator", source_url: "https://example.com/team", source: "official_website",
  }] });
  assert.equal(summary.ownerIdentified, true);
  assert.equal(summary.label, "Owner identified");
});

test("negated, historical, and unconfirmed owner wording never produces ownership", () => {
  for (const role of ["Non-owner partner", "Former owner", "Owner not confirmed"]) {
    const summary = contactQuality({ people: [{
      name: "Avery Park", role, source: "business_license", source_url: "https://state.example/license/1",
    }] });
    assert.equal(summary.ownerIdentified, false);
    assert.equal(summary.ownerFromFiling, false);
  }
});

test("a stale owner-from-filing flag cannot override current people", () => {
  for (const people of [
    [{ name: "Kaspar Basse", role: "Founder, Joe & The Juice", source: "WhatNow", source_url: "https://whatnow.com/exact" }],
    [],
    [{ name: "Walter Long", role: "Property owner / landlord", source: "business_license", source_url: "https://state.example/license/2" }],
  ]) {
    const summary = contactQuality({ owner_from_filing: true, people });
    assert.equal(summary.ownerIdentified, false);
    assert.equal(summary.ownerFromFiling, false);
    assert.doesNotMatch(summary.label, /^Owner identified/);
  }
});

test("an explicit false owner-from-filing override remains respected", () => {
  const summary = contactQuality({ owner_from_filing: false, people: [{
    name: "Maya Chen", role: "Owner", source: "business_license", source_url: "https://state.example/license/3",
  }] });
  assert.equal(summary.ownerFromFiling, false);
  assert.equal(summary.label, "Owner identified");
});

import { collectNormalizedPersonContacts } from "@/lib/person-contacts";
import assert from "node:assert/strict";
import test from "node:test";
import { contactQuality, leadContactStatus, isFilingRecordLink } from "@/lib/contact-quality";
import { normalizePhoneNumbers, normalizeEmails } from "@/lib/restaurant-contacts";

test("detail summary does not turn an unknown or filing recipient into a business line", () => {
  assert.equal(leadContactStatus(contactQuality({phone_numbers: ["4155551212"]})).text, "");
  // Kaia Bowls - Lutz has a DBPR licensee number, not a verified business line.
  const licensee = {number: "8135057619", contact_type: "licensee", source: "health_permit:fl_state_dbpr_new_food_establishment"};
  assert.equal(leadContactStatus(contactQuality({phone_numbers: [licensee], latest_official_filing_date: "2026-09-01"})).text, "Filing contact");
  const business = {...licensee, contact_type: "business"};
  assert.equal(leadContactStatus(contactQuality({phone_numbers: [business], latest_official_filing_date: "2026-09-01"})).text, "Business contact");
});

test("official owner filter excludes property owners, contractors and unnamed records", () => {
  for (const role of ["property_owner", "contractor", "registered_agent", "applicant"]) assert.equal(contactQuality({people:[{name:"Maria Garcia", role, sources:["business_license"]}]}).ownerFromFiling,false);
  assert.equal(contactQuality({people:[{name:"Maria Garcia", role:"owner", sources:["business_license"], source_url:"https://state.example/license/1"}]}).ownerFromFiling,true);
  assert.equal(contactQuality({people:[{name:"Maria Garcia", role:"owner", sources:["website"]}]}).ownerFromFiling,false);
});

test("channel role is preserved through list normalization and remains honest when unknown", () => {
 const phone = normalizePhoneNumbers([{number:"4155551212",contact_type:"business",role:"business",source:"google_maps"}]);
 assert.equal(contactQuality({phone_numbers:phone}).label,"Business contact");
 assert.equal(normalizeEmails([{address:"a@example.com",role:"contractor"}])[0].role,"contractor");
 assert.equal(contactQuality({phone_numbers:["4155551212"]}).label,"Phone available");
 assert.equal(contactQuality({}).label,"No contact yet");
});

test("detail summary recognizes sourced founders without claiming ownership or personal channels", () => {
 const people=["Sean", "Andreanna"].map(name=>({name,role:"Co-founder",is_outreach_contact:true,source_url:"https://www.eatwildroots.com/about-1"}));

 for(const phone_numbers of [[],[{number:"4243781015",role:"Business phone",contact_type:"business"}]]) {
   const quality=contactQuality({people,phone_numbers});
   assert.equal(quality.ownerIdentified,false);
   // A named non-owner contact gets no status line of its own (David, 2026-11-18).
   assert.notEqual(leadContactStatus(quality).text,"Named contact identified");
 }

 assert.equal(leadContactStatus(contactQuality({people:[{...people[0],is_outreach_contact:false}]})).text,"No contact yet");
 assert.equal(leadContactStatus(contactQuality({people:[{...people[0],source_url:null}]})).text,"No contact yet");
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
    "Owner listed"
  );
});

test("development partners and landlords are project contacts, not restaurant owners", () => {
  for (const role of ["Development partner (Verified Hospitality)", "Development partner (Lost Herd Enterprises)", "Property owner / landlord", "Project partner"]) {
    const person = {name:"Walter Long", role, source:"press_coverage", source_url:"https://austin.culturemap.com/story"};
    const normalized = collectNormalizedPersonContacts({people:[person]});
    const summary = contactQuality({people:normalized});
    assert.equal(summary.ownerIdentified, false);
    assert.equal(summary.ownerFromFiling, false);
    assert.equal(summary.label, role === "Property owner / landlord" ? "Property owner · Landlord" : role);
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


test("filing contact filter excludes held and wrong-location people without promoting agents to owners", () => {
  const person = {name:"Maria Garcia", role:"Registered agent", source:"business_license", source_url:"https://state.example/license/1"};
  assert.equal(contactQuality({people:[person]}).filingContact,true);
  assert.equal(contactQuality({people:[person]}).ownerFromFiling,false);

  for (const held of [{location_scope:"other_location"}, {verification_status:"unverified"}, {is_outreach_contact:false}]) {
    assert.equal(contactQuality({people:[{...person,...held}]}).filingContact,false);
  }

  assert.equal(contactQuality({people:[{...person,source_url:null}]}).filingContact,false);
});


test("filing filters reject bulk feeds, raw datasets, empty portals and mislabeled press", () => {
  const urls = [
    "https://www.abc.ca.gov/wp-content/uploads/DailyExport-CSV.zip",
    "https://state.example/records.csv",
    "https://state.example/records?format=csv",
    "https://data.sfgov.org/resource/g8m3-pdis.json",
    "https://data.sfgov.org/Economy-and-Community/Registered-Business-Locations-San-Francisco/g8m3-pdis",
    "https://bizfileonline.sos.ca.gov/search/business",
    "https://firststop.sos.nd.gov/search/business?name=Sample",
    "https://city.example/CitizenAccess/Default.aspx?module=Licenses",
    "https://state.example/#search",
    "https://whatnow.com/orange-county/restaurants/sanaa-cafe-expanding-to-garden-grove-with-new-orange-county-location/#modified-2026-07-20",
  ];

  for (const source_url of urls) {
    assert.equal(isFilingRecordLink(source_url), false, source_url);
    const q=contactQuality({people:[{name:"Sadeq Alaqel",role:"Owner",source:"ca_sos",source_url}]});
    assert.equal(q.filingContact,false,source_url);
    assert.equal(q.ownerFromFiling,false,source_url);
  }
});

test("exact filing records and PDFs remain usable without inventing owner roles", () => {
  const urls = [
    "https://bizfileonline.sos.ca.gov/api/report/GetImageByNum/121035025103029001109157027212117015057054125013",
    "https://state.example/license/123",
    "https://state.example/license/2026-1234",
    "https://state.example/search?licenseNumber=12345",
    "https://city.example/selfservice#/permit/123456",
    "https://city.example/meetings/2026-07-21-licensing.pdf",
  ];

  for (const source_url of urls) {
    assert.equal(isFilingRecordLink(source_url),true,source_url);
    const q=contactQuality({people:[{name:"Perla K Hernandez Ramos",role:"Manager, Member",source:"ca_sos",source_url}]});
    assert.equal(q.filingContact,true,source_url);
    assert.equal(q.ownerFromFiling,false,source_url);
  }

  assert.equal(contactQuality({people:[{name:"Sadeq Alaqel",role:"Owner",source:"press_coverage",source_url:"https://whatnow.com/orange-county/restaurants/sanaa-cafe/"}]}).ownerIdentified,true);
});


test("reviewed Loco operator homepage identifies the brand founder/owner without a local-opening claim", () => {
 const person = {name:"Anabelle Lockwood", role:"Founder / Owner", roles:["Founder / Owner"],
   owner_verified:true, role_verified:true, location_scope:"brand_group", is_outreach_contact:true,
   source_url:"https://thelocolemon.godaddysites.com/", source:"manual_audit:named_coverage_20261005",
   role_evidence:[{roles:["Founder / Owner"], source_kind:"web", status:"supported", sources:[{
     url:"https://thelocolemon.godaddysites.com/", label:"The Loco Lemon operator website — checked October 5, 2026",
   }]}],
 };

 for (const role of ["Founder / Owner", "Owner", "Founder"]) {
   const quality=contactQuality({people:[{...person,role,roles:[role],role_evidence:[{...person.role_evidence[0],roles:[role]}]}],latest_official_filing_date:"2026-09-29"});
   assert.equal(quality.ownerIdentified,true);
   assert.equal(quality.ownerFromFiling,false);
   assert.match(leadContactStatus(quality).text,/^Owner identified: Anabelle Lockwood · Source: thelocolemon\.godaddysites\.com$/);
   assert.equal(quality.hasPhoneEmail,false);
 }

 const legacy={...person,role_evidence:undefined,attribution_sources:[{url:person.source_url,label:"The Loco Lemon operator website",role:"Founder / Owner"}]};
 assert.match(leadContactStatus(contactQuality({people:[legacy]})).text,/^Owner identified: Anabelle Lockwood · Source: thelocolemon\.godaddysites\.com$/);

 for (const limit of [{role_verified:false},{owner_verified:false},{location_scope:"other_location"},{is_outreach_contact:false},{role:"Former owner",roles:["Former owner"]}]) {
   assert.equal(contactQuality({people:[{...person,...limit}]}).ownerIdentified,false);
 }

 const unrelatedHomepage={...person,role_evidence:[{...person.role_evidence[0],sources:[{url:"https://example.com/",label:"Public web"}]}]};
 assert.equal(contactQuality({people:[unrelatedHomepage]}).ownerIdentified,false);
});

test("listed people with no phone or email never read as no contact (M7 audit, 2026-11-26)", () => {
 // 0065c814: "Contacts (2) No contact yet  Amy Willis … Daniel James Willis".
 const members=["Amy Willis","Daniel James Willis"].map(name=>({name,role:"Member",roles:["Member"],source:"abc_licenses",
   provenance:{source:"abc_licenses",source_type:"abc_licenses",source_label:"Liquor license"},role_class:"owner",contact_type:"owner"}));

 assert.equal(leadContactStatus(contactQuality({people:members,phone_numbers:[],emails:[]})).text,"Named contact, no phone or email");
 // 42159e2f: one press-cited operator, no channel.
 const operator={name:"Dennis Barger",role:"press-cited operator",roles:["press-cited operator"],source:"press_coverage:press",role_class:"operator",contact_type:"operator"};
 assert.equal(leadContactStatus(contactQuality({people:[operator],phone_numbers:[],emails:[]})).text,"Named contact, no phone or email");
 // Zero contacts still says so.
 assert.equal(leadContactStatus(contactQuality({people:[],phone_numbers:[],emails:[]})).text,"No contact yet");
});

test("people listed only from a filing also count as named contacts", () => {
 // d2a3e4d3 / c45f3a93: the panel lists a filing signer or agent that contactQuality does not see.
 assert.equal(leadContactStatus(contactQuality({}),1).text,"Named contact, no phone or email");
 assert.equal(leadContactStatus(contactQuality({}),0).text,"No contact yet");
});

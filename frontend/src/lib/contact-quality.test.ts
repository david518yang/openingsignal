import { collectNormalizedPersonContacts } from "@/lib/person-contacts";
import assert from "node:assert/strict";
import test from "node:test";
import { contactQuality } from "@/lib/contact-quality";
import { normalizePhoneNumbers, normalizeEmails } from "@/lib/restaurant-contacts";
test("official owner filter excludes property owners, contractors and unnamed records", () => {
  for (const role of ["property_owner", "contractor", "registered_agent", "applicant"]) assert.equal(contactQuality({people:[{name:"Maria Garcia", role, sources:["business_license"]}]}).ownerFromFiling,false);
  assert.equal(contactQuality({people:[{name:"Maria Garcia", role:"owner", sources:["business_license"]}]}).ownerFromFiling,true);
  assert.equal(contactQuality({people:[{name:"Maria Garcia", role:"owner", sources:["website"]}]}).ownerFromFiling,false);
});
test("channel role is preserved through list normalization and remains honest when unknown", () => {
 const phone = normalizePhoneNumbers([{number:"4155551212",contact_type:"business",role:"business",source:"google_maps"}]);
 assert.equal(contactQuality({phone_numbers:phone}).label,"Business contact only");
 assert.equal(normalizeEmails([{address:"a@example.com",role:"contractor"}])[0].role,"contractor");
 assert.equal(contactQuality({phone_numbers:["4155551212"]}).label,"Number · source not recorded");
 assert.equal(contactQuality({}).label,"No direct contact yet");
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
 assert.equal(contactQuality({people:[{name:"Maria Garcia",role:"managing_member",sources:["business_license"]}]}).label, "Managing member identified");
});

test("organization-only contacts are not presented as named owners", () => {
  assert.equal(
    contactQuality({ people: [{ name: "Picchi Boka Restaurant Group", role: "operator", entity_type: "organization" }] }).label,
    "Operator organization identified"
  );
  assert.equal(
    contactQuality({ people: [{ name: "Maya Chen", role: "owner" }] }).label,
    "Owner identified"
  );
});

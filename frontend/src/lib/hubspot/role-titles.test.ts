import assert from "node:assert/strict";
import test from "node:test";
import { contactCompanyPayload } from "./core";
import { hubspotContactFields } from "./fields";

test("actual Thai Bird partner/operator keeps her role and original citation in the HubSpot preview", () => {
  const source = "https://www.sacurrent.com/food-drink/flavor/san-antonios-thai-bird-opening-second-eatery-in-castle-hills-market/";
  const role = "Business partner / operator";

  const result = contactCompanyPayload({ restaurant_name: "Thai Bird", people: [{
    name: "Kristin Alvarez", role, roles: [role], owner_verified: false,
    location_scope: "same_location", contact_type: "venue_team",
    source: "web_research:tx_accuracy_20261004", source_url: source,
    source_title: "SA Current — Thai Bird Castle Hills",
    source_quote: "Chef David Gilbert launched Thai Bird with his business partner and fiancée, Kristin Alvarez.",
    role_evidence: [{ roles: [role], sources: [{ url: source, label: "SA Current — Thai Bird Castle Hills" }], source_kind: "web", status: "supported" }],
  }], phone_numbers: [{ number: "2105550123", role: "Business phone", source_url: "https://example.com/location" }] });

  const person = result.contacts[0];
  assert.equal(person.jobtitle, role);
  assert.match(person.openingsignal_contact_sources, /^Business partner \/ operator · Kristin Alvarez · Source: /);
  assert.ok(person.openingsignal_contact_sources.includes(source));
  assert.ok(person.openingsignal_people.includes(role));
  assert.doesNotMatch(person.openingsignal_contact_sources, /^Owner ·/m);
  assert.equal(person.phone, undefined);
  assert.equal(person.email, undefined);
});

test("partner, investment and operator titles remain precise without becoming Owner", () => {
  for (const role of ["Partner", "Managing partner", "Investment partner", "Stockholder", "Shareholder", "Franchisee", "Licensee", "Operator", "Founder / business partner"]) {
    const person = contactCompanyPayload({ restaurant_name: "Role control", people: [{ name: "Named Person", role }] }).contacts[0];
    assert.equal(person.jobtitle, role);
    assert.ok(person.openingsignal_contact_sources.startsWith(`${role} · Named Person · Source: `));
  }
});

test("explicit local owner roles keep ownership precedence", () => {
  for (const [role, expected] of [["owner", "Owner"], ["Proprietor", "Owner"], ["Co-owner", "Co-owner"], ["Owner / business partner", "Owner"]]) {
    const person = contactCompanyPayload({ restaurant_name: "Role control", people: [{ name: "Named Person", role, location_scope: "same_location" }] }).contacts[0];
    assert.equal(person.jobtitle, expected);
  }
});

test("actual Boardroom ownership stays qualified to the group rather than the local Sports Club", () => {
  const role = "Hospitality partner / Boardroom owner";
  const source = "https://austin.culturemap.com/news/restaurants-bars/austin-sports-club-opening-durant/";

  const person = contactCompanyPayload({ restaurant_name: "Sports Club", people: [{
    name: "Kevin Durant", role, roles: [role], owner_verified: true, location_scope: "brand_group", source_url: source,
  }] }).contacts[0];

  assert.equal(person.jobtitle, `${role} (Brand/group scope · Current location role unconfirmed)`);
  assert.ok(person.openingsignal_contact_sources.includes(source));
  assert.notEqual(person.jobtitle, "Owner");
});

test("unknown, unverified and held role controls retain the existing boundary", () => {
  assert.equal(hubspotContactFields({ people: [{ name: "Unknown Person", contact_name_quality: "unknown_person", role: "Partner" }] }).people.length, 0);
  assert.equal(hubspotContactFields({ people: [{ name: "Named Person", role: "Partner", is_outreach_contact: false }] }).people.length, 0);
  assert.equal(hubspotContactFields({ people: [{ name: "Named Person", role: "Partner", location_scope: "other_location", is_outreach_contact: false }] }).people.length, 0);
  const unverified = contactCompanyPayload({ restaurant_name: "Role control", people: [{ name: "Named Person", role: "Partner (unverified)" }] }).contacts[0];
  assert.notEqual(unverified.jobtitle, "Owner");
  assert.match(unverified.jobtitle, /unverified/i);
  assert.equal(hubspotContactFields({ people: [{ name: "Named Person" }] }).people.length, 0);
});

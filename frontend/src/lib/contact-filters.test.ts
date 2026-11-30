import assert from "node:assert/strict";
import test from "node:test";
import { contactQuality, matchesContactFilter } from "@/lib/contact-quality";
import { collectNormalizedPersonContacts } from "@/lib/person-contacts";

const webOwner = { name: "Maya Chen", role: "Owner", source: "official_website", source_url: "https://restaurant.example/team" };
const filingAgent = { name: "Maya Chen", role: "Agent for Service of Process", source: "ca_sos", source_url: "https://state.example/filing/42" };

test("web owner plus filing agent retains independent role proofs through list/detail round trips", () => {
  let people = collectNormalizedPersonContacts({people: [webOwner, filingAgent]});

  for (let i = 0; i < 3; i++) {
    const summary = contactQuality({people});
    assert.equal(summary.ownerIdentified, true);
    assert.equal(summary.ownerFromFiling, false);
    assert.equal(summary.filingContact, true);
    assert.equal(summary.hasContact, true);
    assert.equal(summary.hasPhoneEmail, false);
    assert.equal(people.length, 1);
    assert.equal(people[0].role_evidence?.length, 2);
    people = collectNormalizedPersonContacts({people: JSON.stringify(people)});
  }
});

test("filing roles retain names without inventing owners", () => {
  for (const role of ["Agent for Service of Process", "Authorized Agent Employee", "Registered agent", "Applicant", "Manager", "Member", "Managing member", "Founder", "Property owner", "Owner's representative"]) {
    const input = {people: [{...filingAgent, role}]};
    assert.equal(matchesContactFilter(input, "filingContact"), true, role);
    assert.equal(matchesContactFilter(input, "ownerIdentified"), false, role);
    assert.equal(matchesContactFilter(input, "hasContact"), true, role);
  }
});

test("owner needs a linked record, not a source slug or website homepage", () => {
  for (const patch of [{source_url: undefined}, {source_url: "https://restaurant.example/"}, {source_url: "javascript:alert(1)"}]) {
    const input = {people: [{...webOwner, ...patch}]};
    assert.equal(matchesContactFilter(input, "ownerIdentified"), false);
    assert.equal(matchesContactFilter(input, "hasContact"), true);
  }

  assert.equal(matchesContactFilter({people:[webOwner]}, "ownerIdentified"), true);
  assert.equal(matchesContactFilter({people:[{...filingAgent, role:"Owner"}]}, "ownerFromFiling"), true);
});

test("channel source cannot establish the owner's name or filing provenance", () => {
  const input = {people: [{name: "Maya Chen", role:"Owner", contact_sources:["ca_sos"]}],
    emails: [{address:"maya@example.com", person_name:"Maya Chen", role:"Owner", source:"business_license", source_url:"https://state.example/filing/42"}]};

  const summary = contactQuality(input);
  assert.equal(summary.hasPhoneEmail, true);
  assert.equal(summary.ownerIdentified, false);
  assert.equal(summary.ownerFromFiling, false);
  assert.equal(contactQuality({people:collectNormalizedPersonContacts(input)}).ownerIdentified, false);
});

test("held and unsupported role claims never pass an ownership filter", () => {
  for (const verification_status of ["rejected", "held", "revoked", "unverified", "conflicting", "candidate", "superseded"]) {
    assert.equal(contactQuality({people:[{...webOwner, verification_status}]}).ownerIdentified, false);
  }

  assert.equal(contactQuality({people:[{...webOwner, is_outreach_contact:false}]}).hasContact, false);
  assert.equal(contactQuality({people:[{...webOwner, name:"Example Holdings LLC"}]}).ownerIdentified, false);
});

test("source-independent filters use normalized channels and names", () => {
  for (const input of [
    {people:JSON.stringify([{name:"Maya Chen", email:"maya@example.com"}])},
    {people:[{name:"Maya Chen", phone:"4155551212"}]},
    {people:[{name:"Maya Chen", emails:[{address:"maya@example.com"}]}]},
    {emails:[{address:"hello@example.com", role:"business"}]},
  ]) {
    assert.equal(matchesContactFilter(input,"hasContact"),true);
    assert.equal(matchesContactFilter(input,"hasPhoneEmail"),true);
    assert.equal(matchesContactFilter(input,"ownerFromFiling"),false);
  }

  assert.equal(matchesContactFilter({people:[{name:"Unknown Person"}]}, "hasContact"),false);
  assert.equal(matchesContactFilter({}, ""),true);
});


test("other-location owners and mixed legacy source kinds stay conservative", () => {
  assert.equal(contactQuality({people:[{...webOwner, location_scope:"other_location"}]}).ownerIdentified,false);
  assert.equal(contactQuality({people:[{...webOwner, sources:["ca_sos"]}]}).ownerFromFiling,false);
});


test("record-specific hash routes remain usable name and role sources", () => {
  assert.equal(contactQuality({people:[{...filingAgent, role:"Owner", source_url:"https://state.example/#/filing/42"}]}).ownerFromFiling,true);
});


test("Has Contact quick select requires a channel, never a name or filing alone", () => {
  for (const people of [[webOwner], [filingAgent], [{...filingAgent, role:"Owner"}]]) {
    assert.equal(contactQuality({people}).hasPhoneEmail, false);
  }

  for (const input of [
    {phone_numbers:["4155551212"]},
    {emails:[{address:"hello@example.com"}]},
    {people:[{...webOwner, email:"maya@example.com"}]},
    {people:[{...filingAgent, phone_number:"4155551212"}]},
  ]) assert.equal(contactQuality(input).hasPhoneEmail, true);
});

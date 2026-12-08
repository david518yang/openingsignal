import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  collectNormalizedPersonContacts,
  isOfficialPersonRole,
  isOrganizationContact,
} from "@/lib/person-contacts";
import { personDisplaySources } from "@/lib/customer-source-links";

describe("collectNormalizedPersonContacts", () => {
  it("keeps Nick Carrera's Asado roles attached to the source that records each role", () => {
    const dia = "https://dia.jacksonville.gov/news/asado-life-restaurant-coming-to-jacksonville-shipyards-marina-support-building";
    const official = "https://www.asadolife.com/blog/asado-life-jax-our-next-chapter-on-the-st-johns-river";

    // Actual stored Asado Life person shape; the additional citation is a negative control.
    const [person] = collectNormalizedPersonContacts({ people: [{
      name: "Nick Carrera", role: "Owner", roles: ["Owner", "Co-founder"],
      source: "press_coverage", source_url: dia, source_title: "dia.jacksonville.gov",
      attribution_sources: [
        { url: dia, label: "dia.jacksonville.gov", source: "press_coverage" },
        { url: official, role: "Co-founder", label: "Official Asado Life Jacksonville announcement" },
        { url: "https://example.com/name-only", label: "Additional mention" },
      ],
      is_outreach_contact: true,
    }] });

    const sources = personDisplaySources(person.attribution_sources || [], [],
      (person.role_evidence || []).map(claim => ({field: `${claim.roles.join(" · ")} role`, sources: claim.sources})));

    assert.deepEqual(sources.map(source => [source.url, source.fields]), [
      [dia, ["Name", "Owner role"]],
      [official, ["Name", "Co-founder role"]],
      ["https://example.com/name-only", ["Name"]],
    ]);
  });

  it("preserves explicit role evidence and leaves aggregate-only roles unlinked", () => {
    const claim = {roles: ["Manager"], sources: [{label: "Filing", url: "https://example.com/filing"}], source_kind: "filing", status: "verified"};

    const [explicit, empty, aggregate] = collectNormalizedPersonContacts({people: [
      {name: "Maya Chen", role: "Owner", source_url: "https://example.com/other", role_evidence: [claim]},
      {name: "Sarah Kim", role: "Owner", source_url: "https://example.com/other", role_evidence: []},
      {name: "John Lee", roles: ["Owner", "Chef"], source_url: "https://example.com/unqualified",
        attribution_sources: [{url: "https://example.com/filing", label: "Filing", roles: ["Manager", "Member"], source: "ca_sos"}]},
    ]});

    assert.deepEqual(explicit.role_evidence, [claim]);
    assert.deepEqual(empty.role_evidence, []);
    assert.deepEqual(aggregate.role_evidence?.find(claim => claim.sources.length)?.roles, ["Manager", "Member"]);
    assert.deepEqual(aggregate.role_evidence?.find(claim => !claim.sources.length)?.roles, ["Owner", "Chef"]);
    assert.equal(aggregate.role_evidence?.some(claim => claim.sources.some(source => source.url === "https://example.com/unqualified")), false);
  });

  it("keeps source-linked stored founders with given names without inventing surnames or channels", () => {
    const people = collectNormalizedPersonContacts({ people: ["Sean", "Andreanna"].map(name => ({
      name, role: "Co-founder", is_outreach_contact: true,
      source_url: "https://www.eatwildroots.com/about-1",
    })) });

    assert.deepEqual(people.map(p => [p.name, p.role, p.contact_name_quality, p.phone, p.email]), [
      ["Sean", "Co-founder", "person", null, null],
      ["Andreanna", "Co-founder", "person", null, null],
    ]);
  });

  it("does not promote unsourced, held, generic, or channel-only founder first names", () => {
    const linked = {role:"Co-founder", is_outreach_contact:true, source_url:"https://example.com/about"};

    for (const person of [
      {...linked, name:"Sean", source_url:null},
      {...linked, name:"Sean", source_url:"not a public URL"},
      {...linked, name:"Sean", is_outreach_contact:false},
      {...linked, name:"Sean", is_outreach_contact:undefined},
      {...linked, name:"Sean", role:"unconfirmed"},
      ...["Founder", "Cofounder", "Co-founder", "Founders", "Owner", "Unknown", "Contact", "None", "TBD", "sean@example.com", "1234"].map(name => ({...linked, name})),
    ]) assert.deepEqual(collectNormalizedPersonContacts({people:[person]}), []);
    assert.deepEqual(collectNormalizedPersonContacts({emails:[{...linked, person_name:"Sean", address:"sean@example.com"}]}), []);
  });

  it("does not resurrect a held permit person from channels or older evidence", () => {
    const restaurant = {
      people: [{ name: "Eric Wright", role: "permit applicant", is_outreach_contact: false }],
      emails: [{ address: "ewright@sojournarchitects.com", person_name: "Eric Wright", source: "building_permits" }],
      phone_numbers: [{ number: "3304137186", person_name: "ERIC WRIGHT", source: "building_permits" }],
      evidence: { abc_key_people: [{ name: "Eric Wright", role: "owner" }] },
    };

    assert.deepEqual(collectNormalizedPersonContacts(restaurant), []);
    assert.equal(restaurant.emails[0].address, "ewright@sojournarchitects.com");
  });

  it("excludes explicitly held channel identities while preserving unrelated named contacts", () => {
    const people = collectNormalizedPersonContacts({
      emails: [
        { address: "filing@example.com", person_name: "Filing Person", is_outreach_contact: false },
        { address: "owner@example.com", person_name: "Maya Chen", role: "owner" },
      ],
      phone_numbers: [{ number: "3304137186", person_name: "Other Person", is_outreach_contact: false }],
    });

    assert.deepEqual(people.map(person => person.name), ["Maya Chen"]);
  });

  it("reads first_name + last_name from restaurants.people", () => {
    const people = collectNormalizedPersonContacts({
      people: [{ first_name: "Maya", last_name: "Chen", phone: "404-555-0199" }],
    });

    assert.equal(people.length, 1);
    assert.equal(people[0].name, "Maya Chen");
    assert.equal(people[0].phone, "404-555-0199");
  });

  it("renders people attached to emails jsonb", () => {
    const people = collectNormalizedPersonContacts({
      emails: [
        { address: "maya@example.com", person_name: "Maya Chen", source: "tabc" },
      ],
    });

    assert.equal(people.length, 1);
    assert.equal(people[0].name, "Maya Chen");
    assert.equal(people[0].email, "maya@example.com");
  });

  it("renders people attached to phone_numbers jsonb", () => {
    const people = collectNormalizedPersonContacts({
      phone_numbers: [
        { number: "214-555-0100", person_name: "Luis Ortega", source: "tx_sales_tax" },
      ],
    });

    assert.equal(people.length, 1);
    assert.equal(people[0].name, "Luis Ortega");
    assert.equal(people[0].phone, "214-555-0100");
  });

  it("does not invent a person from a phone with no name", () => {
    const people = collectNormalizedPersonContacts({
      phone_numbers: [{ number: "214-555-0100" }],
    });

    assert.equal(people.length, 0);
  });

  it("keeps people[] rows with labeled official roles", () => {
    const people = collectNormalizedPersonContacts({
      people: [
        { name: "Priya Shah", role: "owner" },
        { name: "Luis Ortega", roles: ["licensee"] },
        { name: "Mario", title: "chef" },
        { name: "Apex Builders LLC", position: "contractor" },
      ],
    });

    const byRole = new Map(
      people.flatMap((person) =>
        (person.roles ?? []).map((role) => [role.toLowerCase(), person.name])
      )
    );

    assert.equal(people.length, 4);
    assert.equal(byRole.get("owner"), "Priya Shah");
    assert.equal(byRole.get("licensee"), "Luis Ortega");
    assert.equal(byRole.get("chef"), "Mario");
    assert.equal(byRole.get("contractor"), "Apex Builders LLC");
    assert.equal(isOfficialPersonRole("owner"), true);
    assert.equal(isOfficialPersonRole("atlanta_metro_preopen_sources_v1"), false);
  });
});

describe("organization contact classification", () => {
  it("keeps Picchi Boka Restaurant Group visible with its role and source, without classifying it as a person", () => {
    const [organization] = collectNormalizedPersonContacts({
      people: [{
        name: "Picchi Boka Restaurant Group",
        role: "operator",
        phone: "312-555-0101",
        source_url: "https://city.example/permit/123",
        source_title: "City permit",
      }],
    });

    assert.equal(organization.name, "Picchi Boka Restaurant Group");
    assert.deepEqual(organization.roles, ["operator"]);
    assert.equal(organization.phone, "312-555-0101");
    assert.equal(organization.source_url, "https://city.example/permit/123");
    assert.equal(organization.contact_name_quality, "organization");
    assert.equal(organization.entity_type, "organization");
    assert.deepEqual(organization.normalization_warnings, ["entity_name"]);
    assert.equal(isOrganizationContact(organization), true);
  });

  it("preserves an explicit short-brand organization through collection and re-normalization", () => {
    const [storedOrganization] = collectNormalizedPersonContacts({
      people: [{
        name: "Two Hands",
        role: "operator",
        entity_type: "organization",
        source_url: "https://city.example/permits/123",
      }],
    });

    const [renormalizedOrganization] = collectNormalizedPersonContacts({ people: [storedOrganization] });

    assert.equal(storedOrganization.entity_type, "organization");
    assert.equal(storedOrganization.contact_name_quality, "organization");
    assert.equal(renormalizedOrganization.entity_type, "organization");
    assert.equal(renormalizedOrganization.contact_name_quality, "organization");
    assert.equal(isOrganizationContact(renormalizedOrganization), true);
  });

  it("continues to classify a named human as a person", () => {
    const [person] = collectNormalizedPersonContacts({
      people: [{ name: "Maya Chen", role: "owner", source_url: "https://state.example/license/456" }],
    });

    assert.equal(person.contact_name_quality, "person");
    assert.equal(person.entity_type, undefined);
    assert.equal(isOrganizationContact(person), false);
  });
});

  it("rejects blank or contact-text organization rows", () => {
    const people = collectNormalizedPersonContacts({
      people: [
        { name: "", entity_type: "organization", role: "operator" },
        { name: "hello@example.com", entity_type: "organization", role: "operator" },
      ],
    });

    assert.equal(people.length, 0);
  });

  it("does not merge an organization with a same-named human", () => {
    const people = collectNormalizedPersonContacts({
      people: [
        { name: "Morgan Stanley", entity_type: "organization", role: "operator" },
        { name: "Morgan Stanley", role: "owner", source_url: "https://state.example/license/1" },
      ],
    });

    assert.equal(people.length, 2);
    assert.equal(people.filter(isOrganizationContact).length, 1);
    assert.equal(people.filter(person => !isOrganizationContact(person))[0].contact_name_quality, "person");
  });

  it("preserves raw_name when an ABC name carries a double-space surname boundary", () => {
    const people = collectNormalizedPersonContacts({
      people: [
        { name: "FAHEL  TAMER EMAD", role: "ABC primary owner", source: "abc_licenses" },
        { name: "Maya Chen", role: "Owner", source: "ca_sos" },
      ],
    });

    assert.equal(people[0].raw_name, "FAHEL  TAMER EMAD");
    assert.equal(people[1].raw_name, null);
  });

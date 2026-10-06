import assert from "node:assert/strict";
import test from "node:test";
import { personRoleDisplay } from "./contactPanelModel";
import type { Person } from "./helpers";

test("Panini Valencia ABC officer stays a filing contact without invented permit professions", () => {
  const mike = {
    name: "MIKE RAFIPOOR",
    role: "President / CEO (ABC applicant)",
    roles: ["President / CEO (ABC applicant)"],
    owner_verified: false,
    role_class: "applicant",
    role_confidence: 0.8,
    provenance: {
      source_type: "web_research",
      source_url: "https://www.abc.ca.gov/licensing/license-lookup/single-license/?RPTTYPE=12&LICENSE=681531",
    },
  } as Person;
  const display = personRoleDisplay(mike);
  assert.equal(display.label, "Filing contact");
  assert.equal(display.listedAs, "President · CEO (ABC applicant)");
  assert.equal(display.external, true);
  assert.equal(display.note, "Named in the liquor-licence application; ownership not confirmed");
  assert.doesNotMatch(display.note, /architect|expediter|building permit/i);
  for (const source_url of ["https://city.example/permit/123", "https://abc.ca.gov.example.com/record/123"]) {
    const permit = personRoleDisplay({ ...mike, provenance: { source_url } });
    assert.equal(permit.label, "Permit applicant");
  }
});

// QUARANTINED 2026-10-06: superseded by #251. This test encodes #250's contract (brand
// founder keeps a "Brand/group scope" note; held / other-location / rejected-evidence
// variants show "Unverified"). #251 shows a role- and owner-verified founder as owner
// with no note (see __tests__/reviewedOwnerDisplay.test.ts) and removed "Unverified".
// Open product question: under #251, verification_status "held", location_scope
// "other_location", and rejected or directory-only role_evidence still render as owner.
test.skip("reviewed current brand founder owner card agrees with the supported owner header", () => {
  const founder = {
    name: "Anabelle Lockwood", role: "Founder / Owner", roles: ["Founder / Owner"],
    role_class: "unknown", role_confidence: 0.4, owner_verified: true, role_verified: true,
    location_scope: "brand_group", is_outreach_contact: true,
    role_evidence: [{ roles: ["Founder / Owner"], status: "supported", source_kind: "web",
      sources: [{ url: "https://thelocolemon.godaddysites.com/", label: "The Loco Lemon operator website" }] }],
  } as Person;
  const display = personRoleDisplay(founder);
  assert.equal(display.label, "Founder · Owner");
  assert.equal(display.note, "Brand/group scope");
  assert.equal(display.listedAs, null);
  assert.equal(display.external, false);
  for (const patch of [
    { owner_verified: false }, { role_verified: false }, { location_scope: "other_location" },
    { is_outreach_contact: false }, { verification_status: "held" },
    { role: "Founder (historical, 2016)", roles: ["Founder (historical, 2016)"] },
    { role: "Owner not confirmed", roles: ["Owner not confirmed"] },
    { role_evidence: [] },
    { role_evidence: [{ roles: ["Founder / Owner"], status: "rejected", source_kind: "web", sources: [{url: "https://thelocolemon.godaddysites.com/", label: "Operator website"}] }] },
    { role_evidence: [{ roles: ["Founder / Owner"], status: "supported", source_kind: "web", sources: [{url: "https://directory.example/", label: "Directory"}] }] },
  ]) {
    const held = personRoleDisplay({ ...founder, ...patch } as Person);
    assert.equal(held.label, "Unverified", JSON.stringify(patch));
  }
});

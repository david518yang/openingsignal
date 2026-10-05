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

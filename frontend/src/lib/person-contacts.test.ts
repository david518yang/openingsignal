import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  collectNormalizedPersonContacts,
  isOfficialPersonRole,
} from "@/lib/person-contacts";

describe("collectNormalizedPersonContacts", () => {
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

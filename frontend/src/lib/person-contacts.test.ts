import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { collectNormalizedPersonContacts } from "@/lib/person-contacts";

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
});

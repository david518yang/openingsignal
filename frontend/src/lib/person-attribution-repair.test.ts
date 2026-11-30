import test from "node:test";
import assert from "node:assert/strict";
import { repairPeopleAttribution } from "@/lib/person-attribution-repair";
import { normalizePersonContact } from "@/lib/person-contacts";

const ev = {
  id: "e1",
  source: "business_license",
  raw_data: {
    source_url: "https://example.gov/record",
    contacts: [{ name: "Jane Doe", phone: "2125550100" }],
  },
  collected_at: "2026-09-16",
};

const ex = {
  evidence_id: "e1",
  source: "business_license",
  collected_at: "2026-09-16",
  result: {
    people: [{ name: "Jane Doe", role: "Owner", phone: "2125550100" }],
  },
};

test("adds explicit name and phone with record provenance, preserving existing metadata", () => {
  const row = {
    id: "r",
    people: [{ name: "Jane Doe", custom: "keep", phone: "2125550199" }],
    phone_numbers: [],
    emails: [],
  };

  const before = structuredClone(row);
  const { patch } = repairPeopleAttribution(row, [ev], [ex]);
  assert.deepEqual(row, before);
  assert.equal(patch.people[0].custom, "keep");
  assert.equal(patch.people[0].phone, "2125550199");
  assert.equal(
    patch.people[0].phone_numbers.find((p: any) => p.number === "2125550100")
      .attribution_sources[0].evidence_id,
    "e1",
  );
  assert.deepEqual(
    repairPeopleAttribution({ ...row, ...patch }, [ev], [ex]).patch,
    {},
  );
});

test("never assigns a loose business number to the only owner", () => {
  const { patch } = repairPeopleAttribution(
    {
      id: "r",
      people: [{ name: "Jane Doe", role: "Owner" }],
      phone_numbers: ["2125550100"],
    },
    [ev],
    [],
  );

  assert.equal(patch.people?.[0].phone, undefined);
});

test("nested legacy contact values normalize without borrowing name-source proof", () => {
  const row = {
    id: "r",
    people: [
      {
        name: "Jane Doe",
        source_url: "https://example.com/biography",
        contact_info: {
          phones: ["2125550100"],
          emails: [{ email: "jane@example.com" }],
        },
      },
    ],
  };

  const { patch } = repairPeopleAttribution(row, [], []);
  assert.equal(patch.people[0].phone, "2125550100");
  assert.equal(patch.people[0].email, "jane@example.com");
  assert.equal(patch.people[0].phone_numbers[0].attribution_sources, undefined);
  assert.deepEqual(
    repairPeopleAttribution({ ...row, ...patch }, [], []).patch,
    {},
  );
});

test("paid enrichment is preserved and not promoted into public contact arrays", () => {
  const p = {
    name: "Jane Doe",
    retrieved_at: "2026-09-01",
    phone: "2125550199",
    sources: ["pdl"],
  };

  const { patch } = repairPeopleAttribution(
    { id: "r", people: [p] },
    [ev],
    [ex],
  );

  assert.equal(patch.people, undefined);
});

test("new contractor keeps the explicit role and is not made an operator", () => {
  const { patch } = repairPeopleAttribution(
    { id: "r", people: [] },
    [ev],
    [
      {
        ...ex,
        result: {
          people: [
            { name: "Jane Doe", role: "Contractor", phone: "2125550100" },
          ],
        },
      },
    ],
  );

  assert.equal(patch.people[0].is_outreach_contact, false);
  assert.equal(patch.people[0].role, "Contractor");
});

test("frontend normalization preserves per-contact links and all contact values", () => {
  const raw = {
    name: "Jane Doe",
    phone_numbers: [
      {
        number: "2125550100",
        attribution_sources: [
          { url: "https://example.gov/record", label: "Record" },
        ],
      },
    ],
    emails: [
      {
        address: "jane@example.com",
        attribution_sources: [
          { url: "https://example.com/contact", label: "Contact page" },
        ],
      },
    ],
    attribution_sources: [
      { url: "https://example.gov/officer", label: "Officer record" },
    ],
  };

  const p = normalizePersonContact(raw)!;
  assert.equal(
    p.phone_numbers?.[0].attribution_sources?.[0].url,
    "https://example.gov/record",
  );
  assert.equal(
    p.emails?.[0].attribution_sources?.[0].url,
    "https://example.com/contact",
  );
  assert.equal(p.attribution_sources?.[0].label, "Officer record");
});

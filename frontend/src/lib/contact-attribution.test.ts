import test from "node:test";
import assert from "node:assert/strict";
import { attributeContacts, contactSourceUrl } from "@/lib/contact-attribution";
import { normalizePhoneNumbers } from "@/lib/restaurant-contacts";

test("retains legacy email values, names and source labels", () => {
  const rows = attributeContacts({
    emails: [
      "info@example.com",
      {
        email: "person@example.com",
        person: "Jane Doe",
        source: "business_license",
      },
    ],
  });

  assert.equal(rows.length, 2);
  assert.deepEqual(rows[1].names, ["Jane Doe"]);
  assert.equal(rows[1].sources[0].label, "Business license");
});

test("deduplicates US country codes while retaining both source URLs", () => {
  const phones = normalizePhoneNumbers([
    { number: "2125550100", source_url: "https://example.com/a" },
    { number: "2125550100", source_url: "https://example.com/b" },
  ]);

  const [row] = attributeContacts({
    phone_numbers: [...phones, { number: "+1 (212) 555-0100" }],
  });

  assert.equal(row.sources.filter((s) => s.url).length, 2);
});

test("recovers only exact contacts in explicit fields; never guesses an owner", () => {
  const rows = attributeContacts({
    phone_numbers: ["2125550100", "2125550101"],
    evidence: {
      business_license: {
        source_url: "https://example.gov/record",
        people: [
          { name: "Jane Doe", phone: "+1 212 555 0100" },
          { name: "Someone Else", phone: "2125550199" },
        ],
      },
    },
  });

  assert.deepEqual(rows[0].names, ["Jane Doe"]);
  assert.equal(rows[0].sources[0].url, "https://example.gov/record");
  assert.deepEqual(rows[1].names, []);
  assert.deepEqual(rows[1].sources, []);
});

test("rejects withdrawn records, probes, search candidates and copied context", () => {
  const payload = { source_url: "https://example.com/", phone: "2125550100" };

  const [row] = attributeContacts({
    phone_numbers: ["2125550100"],
    evidence: {
      manual_audit: payload,
      web_research: { ...payload, _method: "thin_web_enrich_v2" },
      google_maps: { ...payload, revoked_at: "2026-01-01" },
      web_presence: { candidates: [payload], lead_context: payload },
      business_license: { ...payload, rejected_reason: "wrong_location" },
    },
  });

  assert.deepEqual(row.sources, []);
});

test("does not borrow a sibling document URL and preserves ambiguous names", () => {
  const [row] = attributeContacts({
    emails: [{ address: "shared@example.com" }],
    evidence: {
      business_license: [
        {
          source_url: "https://example.gov/a",
          contacts: [{ name: "Jane Doe", email: "shared@example.com" }],
        },
        { contacts: [{ name: "John Doe", email: "shared@example.com" }] },
      ],
    },
  });

  assert.deepEqual(row.names, ["Jane Doe", "John Doe"]);
  assert.equal(row.sources.filter((s) => s.url).length, 1);
});

test("accepts only usable HTTP source links", () => {
  for (const url of [
    "javascript:alert(1)",
    "https://",
    "https://user:password@example.com",
    "mailto:x@example.com",
  ])
    assert.equal(contactSourceUrl(url), null);
});

test("API attribution survives normalizing phone rows without adding contacts", () => {
  const payload = {
    phone_numbers: [{ number: "2125550100" }],
    contact_attribution: [
      {
        kind: "phone",
        value: "2125550100",
        names: ["Jane Doe"],
        sources: [{ url: "https://example.gov/a", label: "License" }],
      },
      { kind: "email", value: "extra@example.com", names: [], sources: [] },
    ],
  };

  const rows = attributeContacts(payload);
  assert.equal(rows.length, 1);
  assert.deepEqual(rows[0].names, ["Jane Doe"]);
  assert.equal(rows[0].sources[0].label, "License");
});

import assert from "node:assert/strict";
import { test } from "node:test";

import {
  contactEnrichmentFromResult,
  MAX_SAVED_CARD_PHONES,
  savedContactLists,
} from "./contact-enrichment-access";

function phone(number: string, stale = false) {
  return { number, type: "Mobile", carrier: null, carrier_type: "WIRELESS", last_seen: "2026-09-01", stale };
}

// Zim's Cafe (Bakersfield, 2026-12-07): one lookup returned 21 phones and the
// card listed every one, stale numbers too.
test("savedContactLists drops stale phones and keeps the first three, best first", () => {
  const phones = [
    phone("+17073325208"),
    phone("+17076941454", true),
    phone("+17072423084"),
    phone("+17073380264"),
    phone("+17073890073"),
    phone("+17076648881", true),
  ];

  const lists = savedContactLists({ phones, emails: [], sources: ["searchbug"] });

  assert.equal(MAX_SAVED_CARD_PHONES, 3);
  assert.deepEqual(
    lists.phone_numbers,
    [
      { number: "+17073325208", source: "searchbug" },
      { number: "+17072423084", source: "searchbug" },
      { number: "+17073380264", source: "searchbug" },
    ]
  );
});

test("savedContactLists keeps every phone when there are three or fewer fresh ones", () => {
  const lists = savedContactLists({ phones: [phone("+17073325208"), phone("+17076941454", true)], sources: [] });

  assert.deepEqual(lists.phone_numbers, [{ number: "+17073325208", source: "provider_lookup" }]);
});

test("contactEnrichmentFromResult preserves verified and unverified match metadata for panel reopen persistence", () => {
  const verified = contactEnrichmentFromResult("Sadie Newman", {
    cached: false,
    matched: true,
    has_direct_contact: true,
    phone: "+13105550100",
    email: "sadie@example.com",
    phone_type: "Mobile",
    carrier: null,
    carrier_type: null,
    sources: ["searchbug"],
    confidence: 0.9,
    retrieved_at: "2026-12-07T00:00:00.000Z",
    lookupCount: 1,
    lookupLimit: 30,
    verified: true,
    verification_grade: "B",
    match_status: "verified",
    phones: [phone("+13105550100")],
    emails: ["sadie@example.com"],
  });

  assert.equal(verified.match_status, "verified");
  assert.equal(verified.unverified_possible_match, undefined);
  assert.equal(verified.phone, "+13105550100");
  assert.equal(verified.phones?.length, 1);

  const possible = contactEnrichmentFromResult("Tamer Fahel", {
    cached: false,
    matched: true,
    has_direct_contact: false,
    phone: "+16615550199",
    email: null,
    phone_type: "Mobile",
    carrier: null,
    carrier_type: null,
    sources: ["searchbug_unverified"],
    confidence: 0,
    retrieved_at: "2026-12-07T00:00:00.000Z",
    lookupCount: 2,
    lookupLimit: 30,
    verified: false,
    verification_grade: null,
    match_status: "unverified_possible_match",
    match_basis: [],
    match_reasons: ["candidate_name_mismatch"],
    match_provider: "searchbug",
    phones: [],
    emails: [],
  });

  assert.equal(possible.match_status, "unverified_possible_match");
  assert.equal(possible.has_direct_contact, true);
  assert.equal(possible.phone, null);
  assert.equal(possible.unverified_possible_match?.phone, "+16615550199");
  assert.deepEqual(possible.unverified_possible_match?.reasons, ["candidate_name_mismatch"]);
});

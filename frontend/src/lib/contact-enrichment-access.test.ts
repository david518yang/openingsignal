import assert from "node:assert/strict";
import { test } from "node:test";

import { MAX_SAVED_CARD_PHONES, savedContactLists } from "./contact-enrichment-access";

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

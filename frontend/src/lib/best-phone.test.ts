import assert from "node:assert/strict";
import { test } from "node:test";

import { orderBestPhoneFirst, savedPhoneNotes } from "./best-phone";

const line = (kind: "phone" | "email", value: string) => ({ kind, value });

// Zim's Cafe (2026-12-07): the lookup's best number was third in the list and
// looked like every other number.
test("orderBestPhoneFirst moves the lookup's main phone to the top and names it", () => {
  const contacts = [
    line("phone", "+17072423084"),
    line("email", "a@example.com"),
    line("phone", "(707) 332-5208"),
    line("phone", "+17073380264"),
  ];

  const result = orderBestPhoneFirst(contacts, "+17073325208");

  assert.equal(result.bestPhoneKey, "7073325208");
  assert.deepEqual(
    result.contacts.map(contact => contact.value),
    ["(707) 332-5208", "+17072423084", "a@example.com", "+17073380264"]
  );
});

test("orderBestPhoneFirst marks nothing with only one phone", () => {
  const contacts = [line("phone", "+17073325208"), line("email", "a@example.com")];

  const result = orderBestPhoneFirst(contacts, "+17073325208");

  assert.equal(result.bestPhoneKey, null);
  assert.deepEqual(result.contacts, contacts);
});

test("orderBestPhoneFirst marks nothing when the main phone is not listed", () => {
  const contacts = [line("phone", "+17072423084"), line("phone", "+17073380264")];

  assert.equal(orderBestPhoneFirst(contacts, null).bestPhoneKey, null);
  assert.equal(orderBestPhoneFirst(contacts, "+16615550100").bestPhoneKey, null);
});

test("savedPhoneNotes gives each lookup phone its type and last-seen month", () => {
  const notes = savedPhoneNotes([
    { number: "+17073325208", type: "Mobile", carrier: null, carrier_type: null, last_seen: "2026-09-01", stale: false },
    { number: "+17072423084", type: "OtherPhone", carrier: null, carrier_type: null, last_seen: "2026-11-01", stale: false },
    { number: "+17076648816", type: "Residential", carrier: null, carrier_type: null, last_seen: null, stale: false },
    { number: "+17070000000", type: null, carrier: null, carrier_type: null, last_seen: null, stale: false },
  ]);

  assert.equal(notes.get("7073325208"), "Mobile · seen Sep 2026");
  assert.equal(notes.get("7072423084"), "seen Nov 2026");
  assert.equal(notes.get("7076648816"), "Landline");
  assert.equal(notes.has("7070000000"), false);
});

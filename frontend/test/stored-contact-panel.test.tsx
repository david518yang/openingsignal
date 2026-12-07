import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { DetailPanelContacts } from "../src/components/detail-panel/DetailPanelContacts";
import type { Restaurant } from "../src/lib/api";
import type { Person } from "../src/components/detail-panel/helpers";
import type { UserContactEnrichment } from "../src/lib/contact-enrichment-access";

// FM-OS-241-B: paid contacts come back from /api/pdl/enrich/stored on a
// normal lead load, not from restaurants_prod.people.
const owner = { name: "Sadie Newman", role: "Manager, Member", source: "ca_sos" } as Person;

function render(saved: UserContactEnrichment[]) {
  const restaurant = { id: "lead-1", restaurant_name: "Ben's Bagels", people: [owner] } as Restaurant;
  const map = new Map(saved.map((row) => [row.person_name.toLowerCase(), row]));

  return renderToStaticMarkup(<AppRouterContext.Provider value={{back(){},forward(){},refresh(){},push(){},replace(){},prefetch(){}}}>
    <DetailPanelContacts restaurant={restaurant} allPeople={[owner]} userContactEnrichments={map} contactEnrichmentTier="pro" />
  </AppRouterContext.Provider>);
}

test("stored verified contact renders for the unlocking user", () => {
  const html = render([{
    person_name: "Sadie Newman", has_direct_contact: true,
    phone: "+13105550100", email: "sadie@example.com", sources: ["searchbug"],
    confidence: 0.9, retrieved_at: "2026-10-24T00:00:00.000Z", verification_grade: "B", match_status: "verified",
  }]);

  assert.match(html, /555-?0100/);
  assert.match(html, /sadie@example\.com/);
  assert.doesNotMatch(html, /Possible match/i);
});

test("stored unverified possible match renders with its unverified label", () => {
  const html = render([{
    person_name: "Sadie Newman", has_direct_contact: true, match_status: "unverified_possible_match",
    retrieved_at: "2026-10-24T00:00:00.000Z",
    unverified_possible_match: {
      phone: "+13235550100", email: null, phone_type: "Mobile", carrier: null, carrier_type: null,
      provider: "searchbug", basis: [], reasons: [], candidate_count: 1, retrieved_at: "2026-10-24T00:00:00.000Z",
    },
  }]);

  assert.match(html, /555-?0100/);
  assert.match(html, /Unverified possible match/);
  assert.doesNotMatch(html, /may be a different person/);
});

test("an unlock row without stored values shows no contact", () => {
  const html = render([{ person_name: "Sadie Newman", has_direct_contact: true }]);
  assert.doesNotMatch(html, /555-?0100/);
});

// Zim's Cafe (2026-12-07): the lookup's best number looked like every other one.
test("the lookup's best phone is listed first with the best-number mark", () => {
  const phone = (number: string) => ({ number, type: "Mobile", carrier: null, carrier_type: null, last_seen: "2026-09-01", stale: false });

  const html = render([{
    person_name: "Sadie Newman", has_direct_contact: true,
    phone: "+13105550101", email: null, sources: ["searchbug"], match_status: "verified",
    retrieved_at: "2026-10-24T00:00:00.000Z",
    phones: [phone("+13105550199"), phone("+13105550101"), phone("+13105550142")],
  }]);

  assert.equal(html.match(/data-best-phone="true"/g)?.length, 1);
  const marked = html.indexOf('data-best-phone="true"');
  assert.ok(marked < html.indexOf("555-0199") && marked < html.indexOf("555-0142"));
  assert.ok(html.indexOf("555-0101") < html.indexOf("555-0199"));
});

test("a single phone gets no best-number mark", () => {
  const html = render([{
    person_name: "Sadie Newman", has_direct_contact: true,
    phone: "+13105550100", email: null, sources: ["searchbug"], match_status: "verified",
  }]);

  assert.doesNotMatch(html, /data-best-phone/);
});

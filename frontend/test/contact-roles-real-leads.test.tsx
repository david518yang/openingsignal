/**
 * The Contacts section and Instagram evidence, rendered from real leads
 * (src/components/detail-panel/__tests__/contactRolesRealLeads.fixture.json,
 * captured read-only from prod on 2026-10-04 and pseudonymized). `labelled`
 * rows are the same leads after the backend contact_roles labeller
 * (openingsignal_backend PR #1093) ran over them in a dry run.
 */
import React from "react";
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { DetailPanelContacts } from "../src/components/detail-panel/DetailPanelContacts";
import { EvidenceFeed } from "../src/components/detail-panel/EvidenceFeed";
import { collectAllPeople } from "../src/components/detail-panel/helpers";
import { collectHeldPersonContacts, collectNormalizedPersonContacts, safeJsonArray } from "../src/lib/person-contacts";
import { normalizePhoneNumbers } from "../src/lib/restaurant-contacts";
import type { Restaurant } from "../src/lib/api";

type Lead = { key: string; lead: Record<string, unknown>; labelled: Record<string, unknown>; evidence: Record<string, unknown> };
const LEADS: Lead[] = JSON.parse(readFileSync(
  new URL("../src/components/detail-panel/__tests__/contactRolesRealLeads.fixture.json", import.meta.url), "utf8")).leads;

/** The restaurant as the detail API serves it (contact fields of normalizeRestaurantRow). */
function served(key: string, variant: "stored" | "labelled"): Restaurant {
  const item = LEADS.find(lead => lead.key === key)!;
  const row: Record<string, unknown> = { ...item.lead, ...(variant === "labelled" ? item.labelled : {}), evidence: item.evidence };
  return {
    ...row,
    phone_numbers: normalizePhoneNumbers(row.phone_numbers),
    emails: safeJsonArray(row.emails),
    people: collectNormalizedPersonContacts({ people: row.people, emails: row.emails, phone_numbers: row.phone_numbers, evidence: row.evidence }),
    held_people: collectHeldPersonContacts({ people: row.people }),
  } as unknown as Restaurant;
}

const router = { back() {}, forward() {}, refresh() {}, push() {}, replace() {}, prefetch() {} };
function contacts(restaurant: Restaurant) {
  return renderToStaticMarkup(<AppRouterContext.Provider value={router}>
    <DetailPanelContacts restaurant={restaurant} allPeople={collectAllPeople(restaurant)} userContactEnrichments={new Map()} contactEnrichmentTier="pro" />
  </AppRouterContext.Provider>);
}
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

test("1428 W Glenoaks: the landlord and the design firm are on file, labelled, sourced, and not enrichable", () => {
  const before = text(contacts(served("glenoaks_1428", "stored")));
  const html = contacts(served("glenoaks_1428", "labelled"));
  const after = text(html);
  assert.match(before, /Enrich/);
  assert.match(after, /Other people on file \(not the owner\) \(2\)/);
  assert.match(after, /Landlord Listed as: Permit owner Owns the property, not the restaurant Source: Building permit/);
  assert.match(after, /Architect \/ designer phone · Source:/);
  assert.doesNotMatch(after, /\bEnrich\b/);
});

test("the old Rambla Sushi address: an unprovable Maps number reads Unverified, not Business", () => {
  assert.match(text(contacts(served("ezo_omakase_rambla", "stored"))), /Business phone · Source: Google Maps/);
  const after = text(contacts(served("ezo_omakase_rambla", "labelled")));
  assert.match(after, /Unverified phone · Source: Google Maps/);
  assert.doesNotMatch(after, /Business phone/);
});

test("owners show a plain role, the source's own words, and a linked source", () => {
  const after = text(contacts(served("magnolia_bakery", "labelled")));
  assert.match(after, /Owner Listed as: Facility owner/);
  assert.match(contacts(served("magnolia_bakery", "labelled")), /Source: <a href="https:\/\/aca-prod\.accela\.com\//);
  assert.match(after, /Permit applicant phone · Source: Health permit/);
});

test("Ask Jeeves and Ironwood: Instagram evidence for an account that is not the lead's verified one is labelled Unverified", () => {
  const jeeves = renderToStaticMarkup(<EvidenceFeed restaurant={served("ask_jeeves", "stored")} />);
  assert.match(jeeves, /@askjeeves_esq/);
  assert.match(jeeves, /Unverified/);
  assert.match(jeeves, /Not confirmed as this restaurant&#x27;s account/);

  const ironwood = renderToStaticMarkup(<EvidenceFeed restaurant={served("ironwood_la", "stored")} />);
  const ohioCard = ironwood.slice(ironwood.indexOf("@ironwoodcafe"), ironwood.indexOf("@ironwoodcafe") + 1500);
  assert.match(ohioCard, /Unverified/);
  // The lead's own column handle stays an Official link.
  assert.match(ironwood, /Official[\s\S]*@ironwoodlagunahills/);
});

test("a verified account's card carries no Unverified label", () => {
  const html = renderToStaticMarkup(<EvidenceFeed restaurant={served("wellas_soul_food", "stored")} />);
  assert.match(html, /@wellassoulfood/);
  assert.doesNotMatch(html, /Unverified/);
});

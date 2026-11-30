import { test } from "node:test";
import assert from "node:assert/strict";

import { customerEvidenceNote } from "@/lib/internal-evidence-note";

test("operator labels are removed and the sentence is kept", () => {
  const cases: Array<[string, string]> = [
    ["Muse pulse 2026-10-12 PHL: Pine Hall officially opens on June 11", "Pine Hall officially opens on June 11"],
    ["Muse pulse 2026-10-12: The space seats 300 guests.", "The space seats 300 guests."],
    ["SW pulse research 2026-10-12: Accela application In Review", "Accela application In Review"],
    ["Research 2026-10-05: 'Pro shop' is Brooklyn Pro Shop LLC", "'Pro shop' is Brooklyn Pro Shop LLC"],
    ["research: ground truth 2026-10-06: Soft opened 9/17/26", "Soft opened 9/17/26"],
    ["Uber Eats South Bay research 2026-09-30 (high): Own IG announced open", "Own IG announced open"],
    ["Pulse r2: Size, hours, Faye Poon", "Size, hours, Faye Poon"],
    ["Pulse 2026-10-04 sf: Former Leo's Oyster Bar", "Former Leo's Oyster Bar"],
    ["tab X: venue site describes the open cafe", "venue site describes the open cafe"],
    ["FW permit dump 2026-10-05: PB26-03282 new drive-thru $700k issued", "PB26-03282 new drive-thru $700k issued"],
  ];

  for (const [note, expected] of cases) assert.equal(customerEvidenceNote(note), expected);
});

test("notes that are only operator bookkeeping are dropped", () => {
  for (const note of [
    "W tab: plain-English card copy from the verified research notes",
    "T tab Muse sweep 2026-10-12: verified brief",
    "FW permit dump 2026-10-05: customer-ready pass",
    "FW permit dump 2026-10-05",
    "Pulse 2026-10-05 brief from the latest research",
    "Research 2026-10-05 brief",
    "held-lead web check 2026-10-06 round 2",
    "Muse pulse 2026-10-12",
    "Matt: Wicker64 has opened - mark it just-opened",
    "held-leads review 2026-10-12",
    "held-leads review 2026-10-12: wrong open badge; status should be pre_open",
  ]) {
    assert.equal(customerEvidenceNote(note), null, note);
  }
});

test("ordinary notes are untouched", () => {
  for (const note of [
    "Opens Friday: tacos and margaritas.",
    "WhatNow 2026-06-24: 13710 Dallas Pkwy Ste H, projected opening Nov 2026",
    "Primary website manually reviewed October 8, 2026: current cocktail menu",
    "soft opened Aug 28 2026; site posts hours",
    "Infatuation review 2026-10-07; opened 2026-10-02",
  ]) {
    assert.equal(customerEvidenceNote(note), note);
  }

  assert.equal(customerEvidenceNote(null), null);
});

test("agent and lane bookkeeping never reaches a card", () => {
  for (const note of [
    "Nov 24 A14 live web-verified operational brief replacing stale pre-open copy",
    "hc5 brief from live sources",
    "wave1 backfill: card copy from live-checked sources",
    "verified by two live sources 2026-10-22",
    "evidence-based copy polish",
    "Applied by Claude agent per David's 10-14 docket",
  ]) {
    assert.equal(customerEvidenceNote(note), null, note);
  }
});

test("an agent label is removed and the fact after it is kept", () => {
  const cases: Array<[string, string]> = [
    [
      "hc1: Fluffy Fluffy's own event page shows the grand opening on 2026-10-16.",
      "Fluffy Fluffy's own event page shows the grand opening on 2026-10-16.",
    ],
    [
      "Berkeleyside: soft opening planned November 2026. Applied by Claude agent per David's 10-14 docket",
      "Berkeleyside: soft opening planned November 2026.",
    ],
    [
      "Eater SF says Lucania comes from the A16 team at the Ferry Building.",
      "Eater SF says Lucania comes from the A16 team at the Ferry Building.",
    ],
  ];

  for (const [note, expected] of cases) assert.equal(customerEvidenceNote(note), expected);
});

// Every distinct operator note and agent label the M7 card audit (2026-11-26) found in `raw_data.note`.
test("reviewer notes with a parenthetical before the colon are dropped", () => {
  for (const note of [
    "kill-blocked review 2026-10-20 (David: apply kills, fix saves): Chez Nanigans, a remodel and rebrand of O'Sullivan's Pub (closed 2020) by the same operator, Josh Snow; still not open, and in a July 2026 lease dispute with a new landlord. Second source: https://www.facebook.com/p/OSullivans-Pub-100063520241871/",
    "kill-blocked review 2026-10-20 (David: apply kills, fix saves): Vincent's Restaurant & Pizzeria (since ~1978) closed in Feb 2026 when its lease expired; a new SLA application for Vincent's of Albertson was filed 2026-08-06 Second source: https://maps.apple.com/place?place-id=IFD8671AB9E35EE3E",
    "kill-blocked review 2026-10-20 (David: apply kills, fix saves): Phoenix Pho - Alliance, Vietnamese pho and coffee bar with drive-thru; soft opening about June 2026, grand opening Sunday 2026-07-05. Second source: https://www.fortworth.com/listing/phoenix-pho-alliance/11046/",
    "kill-blocked review 2026-10-20 (David: apply kills, fix saves): 9000 W Sunset Ste 100 is Christian's restaurant. Kozo, a real new Afro-Asian restaurant, is at 8500 Sunset Blvd Ste B; it held open hiring interviews Oct 13-16, 2026. Second source: https://www.postcard.inc/places/kozo-los-angeles-west-hollywood-JGwa8JQmpq1",
    "Manually read the venue source; exact location checked against existing lead. No opening date inferred.",
  ]) {
    assert.equal(customerEvidenceNote(note), null, note);
  }
});

test("live-check labels, status slugs and prod/staging remarks are cut and the fact is kept", () => {
  const cases: Array<[string, string]> = [
    [
      "A4 live check: OPEN_UNKNOWN_DATE; Uber Eats listing at #09 with daily hours; no dated opening",
      "Uber Eats listing at #09 with daily hours; no dated opening",
    ],
    [
      "newly_operational per live web 2026-10-15: Waldo's Green Hills officially opens Tuesday, September 15 at 11 AM at 4106 Hillsboro Circle.",
      "Waldo's Green Hills officially opens Tuesday, September 15 at 11 AM at 4106 Hillsboro Circle.",
    ],
    [
      "Nashville Guru lists Amorino Gelato opened October 16, 2026. Current menu identifies 2200 Bowline Avenue. Prod still says pre_open while staging says newly_operational.",
      "Nashville Guru lists Amorino Gelato opened October 16, 2026. Current menu identifies 2200 Bowline Avenue.",
    ],
    [
      "Opened May 25 2026 (Reddit, Infatuation review Jun 29, Yelp/UberEats). Lead says pre_open; brief itself says opened. Relocation from Chinatown food court. opened 2026-05-25",
      "Opened May 25 2026 (Reddit, Infatuation review Jun 29, Yelp/UberEats). Relocation from Chinatown food court. opened 2026-05-25",
    ],
    [
      "Don Maguey IG bio 'Muy Pronto TATEMADO OAXACA ASADOR abre sus puertas 5915 SW 8th st'; DBPR inspection 2026-10-16; door_check not_found 2026-11-01.",
      "Don Maguey IG bio 'Muy Pronto TATEMADO OAXACA ASADOR abre sus puertas 5915 SW 8th st'; DBPR inspection 2026-10-16",
    ],
  ];

  for (const [note, expected] of cases) assert.equal(customerEvidenceNote(note), expected);
});

test("agent-written source summaries a rep can read stay on the card", () => {
  // The audit flagged these as agent wording. Each states a real fact and where it came from, so hiding it loses evidence.
  for (const note of [
    "Was a mobile coffee truck; garden storefront at 20655 I-10 Ste 101 had grand opening 2026-09-12 (Eventbrite, IG). Sales-tax first sales 2025-11 is not an opening date.",
    "Torrance grand opening 2026-10-24 at 3720 Sepulveda Blvd Ste 101 (own FB)",
    "Venue IG bio with address/ZIP/phone and a 'now open' post; owner's public introduction with hours and menu.",
    "NNBW 'now open' report with co-owner; venue site; venue IG bio with ZIP.",
    "Opened 2026-09-11 at 1336 27th St (site address; Nocturne is the 1330 neighbour); phone and IG confirmed on the official site.",
  ]) {
    assert.equal(customerEvidenceNote(note), note);
  }
});

test("a KEY=value source row is not a description", () => {
  assert.equal(customerEvidenceNote("RECORD_ID=DEH2025-FFPP-021331; RECORD_NAME=POP UP BAGEL OCEANSIDE; OPENED_DATE=2025-12-17; STATUS=Pending Inspection; BUSINESS_TYPE=Restaurant Food Facility; STREET_ADDRESS=510 VISTA WAY, SUITE# 102; "), null);
});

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

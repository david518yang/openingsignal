import { test } from "node:test";
import assert from "node:assert/strict";

import { isFieldDump, plainLabel } from "@/lib/plain-label";

test("stored slugs and enums read as plain words (M7 audit, 2026-11-26)", () => {
  const cases: Array<[string, string]> = [
    ["new_york_state", "New York State"],
    ["new_york_city", "New York City"],
    ["virginia_abc", "Virginia ABC"],
    ["CLOSED_TEMPORARILY", "Temporarily closed"],
    ["CLOSED_PERMANENTLY", "Permanently closed"],
    ["permit_to_operate", "Permit to operate"],
    ["application_observed_not_opening_proof", "Application on file"],
    // Unknown slugs never show raw.
    ["nashville_davidson", "Nashville davidson"],
    ["SOME_NEW_ENUM", "Some new enum"],
  ];

  for (const [raw, label] of cases) assert.equal(plainLabel(raw), label, raw);
});

test("text that is already plain is left alone", () => {
  for (const value of ["Pending Inspection", "Palm Beach", "Miami-Dade", "SFR", "Issued", "pre_open; target spring 2027"]) {
    assert.equal(plainLabel(value), value);
  }
});

test("KEY=value dumps are not prose", () => {
  assert.equal(isFieldDump("RECORD_ID=DEH2025-FFPP-021331; RECORD_NAME=POP UP BAGEL OCEANSIDE; OPENED_DATE=2025-12-17; STATUS=Pending Inspection; BUSINESS_TYPE=Restaurant Food Facility; STREET_ADDRESS=510 VISTA WAY, SUITE# 102; "), true);
  assert.equal(isFieldDump("RECORD_ID=DEH2025-FFPP-020436; RECORD_NAME=LAS NINAS FRESAS; OPENED_DATE=2025-07-08; ISSUED_DATE=2025-08-14; STATUS=Issued; BUSINESS_TYPE=Microenterprise Home Kitchen; STREET_ADDRESS=1760 DUPONT DR; C"), true);
  assert.equal(isFieldDump("Record #=EH-FDP-25-000646 | Record Type=Food Facility Permit | Opened Date=2025-09-12 00:00:00 | Application Name=EXPRESS MSO | Business Name=EXPRESS MSO"), true);

  for (const prose of [
    "Tenant improvement for a new restaurant; install hood=type I; new grease trap",
    "Interior remodel of existing retail space for a 40-seat cafe.",
    "Change of use from retail to restaurant",
  ]) {
    assert.equal(isFieldDump(prose), false, prose);
  }
});

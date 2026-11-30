import assert from "node:assert/strict";
import { test } from "node:test";
import {
  isEmptyResearchSummary,
  isLeadStreetAddress,
  isOpaqueRecordId,
  monthTokenDisplay,
  streetKey,
} from "./evidenceCardText";

test("isOpaqueRecordId hides scrape row ids, keeps agency numbers", () => {
  assert.equal(isOpaqueRecordId("48coRlvhksDp5oU5pDNbPc"), true);
  assert.equal(isOpaqueRecordId("0fb35137-e0a7-461f-ae50-e99dd9ffdd22"), true);
  assert.equal(isOpaqueRecordId("5f2a9c0e1b3d4e5f6a7b8c9d"), true);

  for (const agency of ["B26-0142", "SR26000948", "00991570-SBPT", "673484", "32100748832:1", "BLD2026-00412"]) {
    assert.equal(isOpaqueRecordId(agency), false, agency);
  }

  assert.equal(isOpaqueRecordId(null), false);
});

test("streetKey treats suffix spellings and case as one street", () => {
  assert.equal(streetKey("13784 Jamboree Road, Irvine, CA, 92602"), streetKey("13784 Jamboree RD"));
  assert.equal(streetKey("2290 East Ventura Boulevard Suite 4"), streetKey("2290 E Ventura Blvd"));
});

test("isLeadStreetAddress needs a numbered street that matches the lead", () => {
  const lead = "13784 Jamboree RD, Irvine, CA 92602";
  assert.equal(isLeadStreetAddress("13784 Jamboree Road, Irvine, CA, 92602", lead), true);
  assert.equal(isLeadStreetAddress("13780 Jamboree Road", lead), false);
  assert.equal(
    isLeadStreetAddress("2855 Stevens Creek Blvd, Santa Clara, CA, 95050", "2855 Stevens Creek Blvd #1891"),
    true
  );
  assert.equal(isLeadStreetAddress("Irvine", "Irvine"), false);
  assert.equal(isLeadStreetAddress(null, lead), false);
});

test("isEmptyResearchSummary drops null search results only", () => {
  assert.equal(isEmptyResearchSummary("No clear opening information found in search results."), true);
  assert.equal(isEmptyResearchSummary("Relevant source pages retrieved for this location."), true);
  assert.equal(isEmptyResearchSummary(""), true);
  assert.equal(
    isEmptyResearchSummary("The Rustic is building a second DFW location at 5805 Grandscape Blvd."),
    false
  );
  assert.equal(
    isEmptyResearchSummary("No opening date found yet, but the permit was issued in May."),
    false
  );
});

test("monthTokenDisplay spells out ISO months only", () => {
  assert.equal(monthTokenDisplay("Opens 2026-06"), "Opens Jun 2026");
  assert.equal(monthTokenDisplay("Opens 2026"), "Opens 2026");
  assert.equal(monthTokenDisplay("Opened 2026-06-15"), "Opened 2026-06-15");
});

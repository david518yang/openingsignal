import assert from "node:assert/strict";
import test from "node:test";
import { csvCell, toCsv } from "../csv";
import {
  FRESHWORKS_DEAL_HEADER,
  freshworksDealCsv,
  freshworksDealFileName,
  freshworksDealRow,
} from "./deal-csv";

const lead = {
  id: "0b0c6f0e-1111-4222-8333-944445555666",
  restaurant_name: "Café Sol, \"Jax\"",
  business_entity_name: "Sol Hospitality LLC",
  address: "123 Main St, Jacksonville, FL 32202",
  city: "Jacksonville",
  state: "FL",
  zip_code: "32202",
  operational_status: "pre_open",
  restaurant_type: "full_service",
  opening_estimate_json: { estimate_range_start: "2027-03-01", estimate_range_end: "2027-05-31" },
  instagram_handle: "cafesoljax",
  people: [{ name: "Maria Lopez", role: "Owner", roles: ["Owner"], is_outreach_contact: true,
    email: "maria@cafesol.com", source: "press_coverage", source_url: "https://news.example.com/cafe-sol" }],
  phone_numbers: [{ number: "+1 904 555 0100", source: "google_maps", contact_type: "business" }],
  emails: [],
};

function cell(row: string[], column: (typeof FRESHWORKS_DEAL_HEADER)[number]) {
  return row[FRESHWORKS_DEAL_HEADER.indexOf(column)];
}

test("one lead becomes one Freshworks deal row with deal, account and contact fields", () => {
  const row = freshworksDealRow(lead);
  assert.equal(row.length, FRESHWORKS_DEAL_HEADER.length);
  assert.equal(cell(row, "Name"), "Café Sol, \"Jax\"");
  assert.equal(cell(row, "Deal value"), "0");
  assert.equal(cell(row, "Lead source"), "OpeningSignal");
  assert.equal(cell(row, "Account name"), "Sol Hospitality LLC");
  assert.equal(cell(row, "Address"), "123 Main St");
  assert.equal(cell(row, "City"), "Jacksonville");
  assert.equal(cell(row, "State"), "FL");
  assert.equal(cell(row, "Zipcode"), "32202");
  assert.equal(cell(row, "Country"), "US");
  assert.equal(cell(row, "First name"), "Maria");
  assert.equal(cell(row, "Last name"), "Lopez");
  assert.equal(cell(row, "Email"), "maria@cafesol.com");
  assert.equal(cell(row, "Operational status"), "pre open");
  assert.equal(cell(row, "Restaurant type"), "full service");
  assert.equal(cell(row, "Estimated opening start"), "2027/03/01");
  assert.equal(cell(row, "Estimated opening end"), "2027/05/31");
  assert.equal(cell(row, "Expected close date"), "2027/03/01");
  assert.equal(cell(row, "OpeningSignal lead ID"), lead.id);
  assert.match(cell(row, "OpeningSignal people and sources"), /Maria Lopez/);
});

test("an open lead gets no expected close date", () => {
  const row = freshworksDealRow({ ...lead, operational_status: "newly_operational" });
  assert.equal(cell(row, "Expected close date"), "");
  assert.equal(cell(row, "Operational status"), "newly operational");
});

test("a lead without a name is refused", () => {
  assert.throws(() => freshworksDealRow({ ...lead, restaurant_name: "" }), /restaurant name/);
});

test("CSV quotes every cell, keeps a BOM, and has exactly one data row", () => {
  const csv = freshworksDealCsv(lead);
  assert.ok(csv.startsWith("﻿\"Name\",\"Deal value\""));
  const lines = csv.slice(1).trimEnd().split("\r\n");
  assert.equal(lines.length, 2);
  assert.ok(lines[1].startsWith("\"Café Sol, \"\"Jax\"\"\",\"0\""));
});

test("CSV cells neutralize spreadsheet formulas but keep phone numbers", () => {
  assert.equal(csvCell("=HYPERLINK(\"x\")"), "\"'=HYPERLINK(\"\"x\"\")\"");
  assert.equal(csvCell("@SUM(A1)"), "\"'@SUM(A1)\"");
  assert.equal(csvCell("+1 (904) 555-0100"), "\"+1 (904) 555-0100\"");
  assert.equal(csvCell("line 1\nline 2"), "\"line 1\nline 2\"");
  assert.equal(toCsv(["a"], [[undefined]]), "\"a\"\r\n\"\"\r\n");
});

test("file name is a safe slug", () => {
  assert.equal(freshworksDealFileName(lead), "cafe-sol-jax-freshworks-deal.csv");
  assert.equal(freshworksDealFileName({ restaurant_name: "!!!" }), "lead-freshworks-deal.csv");
});

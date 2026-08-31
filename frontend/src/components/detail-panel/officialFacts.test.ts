import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { alcoholChipFields } from "@/components/detail-panel/alcoholChip";
import {
  isProvenanceDateKey,
  officialCardDate,
  officialDateAliases,
  officialFacts,
} from "@/components/detail-panel/officialFacts";

const TABC_ACCELA = {
  date: "06/02/2026",
  "record number": "LBDLSR-DAV-2618840",
  "record status": "Active",
  "rlps record type": "Limited Service License",
  "dba/business name": "Famous Friends Inc",
  "expiration date": "06/02/2027",
  "rlps id": "LBDLSR-DAV-2618840",
  report_date: "2026-08-17",
};

const HEALTHSPACE = {
  facility_name: "Midtown Dumpling",
  permit_number: "F-123456",
  status: "Active",
  last_inspection_date: "2026-07-14",
  owner_name: "Midtown Dumpling LLC",
  facility_type: "Restaurant",
  report_date: "2026-08-20",
};

const HANSEN = {
  PERMITNUM: "B2026-4412",
  APPLNAME: "Peachtree Kitchen LLC",
  ISSUEDATE: "2026-05-03",
  STATUS: "Issued",
  WORKDESC: "Tenant finish restaurant",
};

const SALES_TAX_UNDATED = {
  taxpayer_name: "Rio Grande Tacos LLC",
  taxpayer_number: "32081234567",
  outlet_number: "00012",
  outlet_status: "Active",
  report_date: "2026-08-17",
  scraped_at: "2026-08-17T12:04:11Z",
};

const SALES_TAX_DATED = {
  ...SALES_TAX_UNDATED,
  first_sale_date: "2026-06-01",
};

describe("officialFacts — TX/GA official chips", () => {
  it("TABC Accela space-separated keys: number, entity, status, date, type", () => {
    const facts = officialFacts(TABC_ACCELA);
    const chip = alcoholChipFields(TABC_ACCELA);
    assert.equal(facts.identifier, "LBDLSR-DAV-2618840");
    assert.equal(facts.dba, "Famous Friends Inc");
    assert.equal(facts.status, "Active");
    assert.equal(facts.issued, "06/02/2026");
    assert.equal(facts.expiration, "06/02/2027");
    assert.equal(facts.kind, "Limited Service License");
    assert.equal(chip.licenseNumber, facts.identifier);
    assert.equal(chip.status, "Active");
  });

  it("HealthSpace: facility, permit, inspection date — not report_date", () => {
    const facts = officialFacts(HEALTHSPACE);
    assert.equal(facts.dba, "Midtown Dumpling");
    assert.equal(facts.identifier, "F-123456");
    assert.equal(facts.status, "Active");
    assert.equal(facts.issued, "2026-07-14");
    assert.equal(facts.kind, "Restaurant");
    assert.equal(facts.actor, "Midtown Dumpling LLC");
  });

  it("Hansen PERMITNUM / ISSUEDATE / APPLNAME", () => {
    const facts = officialFacts(HANSEN);
    assert.equal(facts.identifier, "B2026-4412");
    assert.equal(facts.issued, "2026-05-03");
    assert.equal(facts.status, "Issued");
    assert.equal(facts.entity, "Peachtree Kitchen LLC");
    assert.equal(facts.actor, "Peachtree Kitchen LLC");
  });

  it("sales tax shows taxpayer/permit text and a real first-sale date", () => {
    const facts = officialFacts(SALES_TAX_DATED);
    assert.equal(facts.entity, "Rio Grande Tacos LLC");
    assert.equal(facts.identifier, "32081234567");
    assert.equal(facts.status, "Active");
    assert.equal(facts.issued, "2026-06-01");
  });

  it("undated sales tax stays undated — report_date is not an opening date", () => {
    const facts = officialFacts(SALES_TAX_UNDATED);
    assert.equal(facts.entity, "Rio Grande Tacos LLC");
    assert.equal(facts.identifier, "32081234567");
    assert.equal(facts.issued, null);
    assert.equal(
      officialCardDate(SALES_TAX_UNDATED, "business_license"),
      null
    );
  });

  it("ABC report_date is provenance, never a card date", () => {
    assert.equal(isProvenanceDateKey("report_date"), true);
    assert.equal(isProvenanceDateKey("abc_export_report_date"), true);
    assert.equal(isProvenanceDateKey("scraped_at"), true);
    assert.equal(isProvenanceDateKey("issue_date"), false);
    assert.equal(officialDateAliases("alcohol_license").includes("report_date"), false);
    assert.equal(officialDateAliases("business_license").includes("scraped_at"), false);
    assert.equal(
      officialCardDate(
        { report_date: "2026-08-17", scraped_at: "2026-08-17T00:00:00Z" },
        "alcohol_license"
      ),
      null
    );
  });
});

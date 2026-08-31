import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { alcoholChipFields } from "@/components/detail-panel/alcoholChip";
import {
  aliasesForBucket,
  bucketForSource,
  collectBucketRecords,
  lookupAliasRaw,
  lowercaseFieldIndex,
} from "@/components/detail-panel/evidenceSourceBuckets";
import {
  isFirstSalesDateKey,
  isProvenanceDateKey,
  officialCardDate,
  officialDateAliases,
  officialFacts,
} from "@/components/detail-panel/officialFacts";
import { sourceRecordUrl } from "@/components/detail-panel/sourceUrls";

/** Live `tx_tabc_license` shape on display_eligible TX doors. */
const TX_TABC_LICENSE = {
  permit_or_license_number: "MB123456",
  license_type: "Mixed Beverage Permit",
  license_id: "2130e38f-adc2-406a-a1ac-f42e3d3e546f",
  status: "Active",
  source_event_date: "2026-05-12",
  source_url: "https://www.tabc.texas.gov/",
  source_record_url: "https://www.tabc.texas.gov/record/MB123456",
  report_date: "2026-08-17",
  licenses: [
    {
      permit_or_license_number: "MB123456",
      license_type: "Mixed Beverage Permit",
      status: "Active",
      source_event_date: "2026-05-12",
    },
  ],
};

/** Live `tx_tabc_pending` shape. */
const TX_TABC_PENDING = {
  application_id: "APP-88912",
  permit_or_license_number: "MB88912",
  license_type: "Wine and Malt Beverage Retailer's Permit",
  status: "Pending",
  source_event_date: "2026-07-02",
};

/** Live `tx_sales_tax` — undated. `report_date` is a scrape stamp. */
const TX_SALES_TAX_UNDATED = {
  taxpayer_name: "Rio Grande Tacos LLC",
  outlet_name: "Rio Grande Tacos",
  permit_or_license_number: "32081234567",
  taxpayer_number: "32081234567",
  report_date: "2026-08-17",
  scraped_at: "2026-08-17T12:04:11Z",
};

/** Live `tx_sales_tax` with permit + first-sales columns. */
const TX_SALES_TAX_DATED = {
  ...TX_SALES_TAX_UNDATED,
  outlet_permit_issue_date: "2026-04-18",
  outlet_first_sales_date: "2026-06-01",
};

/** Live `ga_healthspace_inspections` shape. */
const GA_HEALTHSPACE = {
  name: "Midtown Dumpling",
  permit_number: "F-123456",
  permit_type: "Food Service",
  status: "Active",
  issued_date: "2026-03-01",
  inspection_date: "2026-07-14",
  last_inspection_date: "2026-07-14",
  permit_or_license_number: "F-123456",
  report_date: "2026-08-20",
};

/** Live `atlanta_accela` shape — space-separated Accela keys. */
const ATLANTA_ACCELA = {
  "record number": "BLD-2026-4412",
  record_number: "BLD-2026-4412",
  "permit name": "Restaurant Tenant Buildout",
  permit_or_license_number: "BLD-2026-4412",
  issued_date: "2026-05-03",
  application_date: "2026-03-11",
  source_event_date: "2026-05-03",
  status: "Issued",
  description: "Interior finish for restaurant",
};

/** Live `dekalb_hansen_building_fs` camelCase. Contractor is not the operator. */
const DEKALB_HANSEN = {
  applicationNumber: "B2026-8821",
  applicationName: "Peachtree Kitchen Tenant Finish",
  permit_or_license_number: "B2026-8821",
  issuedDateTime: "2026-05-03T14:22:00",
  application_date: "2026-02-18",
  statusDescription: "Issued",
  OccupancyTypeDescription: "Restaurant",
  primaryContactName: "Apex Builders LLC",
  primaryContactPhone: "404-555-0199",
};

/** Live `building_permits` slice — prefer permit number + latest_status. */
const BUILDING_PERMITS = {
  permit_number: "BP-2026-1001",
  permit_or_license_number: "BP-2026-1001",
  issued_date: "2026-04-09",
  issue_date: "2026-04-09",
  application_date: "2026-01-20",
  latest_status: "Issued",
  report_date: "2026-08-17",
};

/** `abc_licenses` still appears on some TX/GA rows. */
const ABC_LICENSES = {
  status: "PENDING",
  file_number: "00678235",
  report_date: "2026-08-17",
};

describe("officialFacts — live TX/GA official chips", () => {
  it("tx_tabc_license: permit number, type, status, source_event_date — not license_id GUID or report_date", () => {
    const facts = officialFacts(TX_TABC_LICENSE);
    const chip = alcoholChipFields(TX_TABC_LICENSE);
    assert.equal(facts.identifier, "MB123456");
    assert.equal(facts.kind, "Mixed Beverage Permit");
    assert.equal(facts.status, "Active");
    assert.equal(facts.issued, "2026-05-12");
    assert.equal(chip.licenseNumber, "MB123456");
    assert.equal(chip.issued, "2026-05-12");
    assert.equal(officialCardDate(TX_TABC_LICENSE, "alcohol_license"), "2026-05-12");
    assert.equal(
      sourceRecordUrl("tx_tabc_license", TX_TABC_LICENSE),
      TX_TABC_LICENSE.source_record_url
    );
  });

  it("tx_tabc_license licenses[] unwraps onto the same identifier", () => {
    const [row] = collectBucketRecords(TX_TABC_LICENSE);
    const facts = officialFacts(row);
    assert.equal(facts.identifier, "MB123456");
    assert.equal(facts.issued, "2026-05-12");
  });

  it("tx_tabc_pending: application_id and permit number, pending status", () => {
    const facts = officialFacts(TX_TABC_PENDING);
    const chip = alcoholChipFields(TX_TABC_PENDING);
    assert.equal(facts.identifier, "MB88912");
    assert.equal(chip.licenseNumber, "MB88912");
    assert.equal(facts.status, "Pending");
    assert.equal(chip.status, "Pending");
    assert.equal(facts.issued, "2026-07-02");
    assert.equal(facts.kind, "Wine and Malt Beverage Retailer's Permit");
  });

  it("tx_sales_tax undated stays undated — report_date is not an opening or permit date", () => {
    const facts = officialFacts(TX_SALES_TAX_UNDATED);
    assert.equal(facts.entity, "Rio Grande Tacos LLC");
    assert.equal(facts.dba, "Rio Grande Tacos");
    assert.equal(facts.identifier, "32081234567");
    assert.equal(facts.issued, null);
    assert.equal(facts.firstSales, null);
    assert.equal(officialCardDate(TX_SALES_TAX_UNDATED, "business_license"), null);
  });

  it("tx_sales_tax: outlet_permit_issue_date is a permit date; first sales is a card fact, not an opening", () => {
    const facts = officialFacts(TX_SALES_TAX_DATED);
    assert.equal(facts.issued, "2026-04-18");
    assert.equal(facts.firstSales, "2026-06-01");
    assert.equal(officialCardDate(TX_SALES_TAX_DATED, "business_license"), "2026-04-18");
    assert.equal(
      officialCardDate(
        { ...TX_SALES_TAX_UNDATED, outlet_first_sales_date: "2026-06-01" },
        "business_license"
      ),
      null
    );
  });

  it("ga_healthspace_inspections: name, permit, issued_date — not report_date", () => {
    const facts = officialFacts(GA_HEALTHSPACE);
    assert.equal(facts.dba, "Midtown Dumpling");
    assert.equal(facts.identifier, "F-123456");
    assert.equal(facts.status, "Active");
    assert.equal(facts.kind, "Food Service");
    assert.equal(facts.issued, "2026-03-01");
    assert.equal(officialCardDate(GA_HEALTHSPACE, "health_permit"), "2026-03-01");
  });

  it("atlanta_accela: record number, permit name, issued_date", () => {
    const facts = officialFacts(ATLANTA_ACCELA);
    assert.equal(facts.identifier, "BLD-2026-4412");
    assert.equal(facts.dba, "Restaurant Tenant Buildout");
    assert.equal(facts.kind, "Restaurant Tenant Buildout");
    assert.equal(facts.status, "Issued");
    assert.equal(facts.issued, "2026-05-03");
    assert.equal(officialCardDate(ATLANTA_ACCELA, "building_permit"), "2026-05-03");
  });

  it("dekalb_hansen_building_fs: application number/name, occupancy, contractor is not actor", () => {
    const facts = officialFacts(DEKALB_HANSEN);
    assert.equal(facts.identifier, "B2026-8821");
    assert.equal(facts.dba, "Peachtree Kitchen Tenant Finish");
    assert.equal(facts.status, "Issued");
    assert.equal(facts.kind, "Restaurant");
    assert.equal(facts.issued, "2026-05-03T14:22:00");
    assert.equal(officialCardDate(DEKALB_HANSEN, "building_permit"), "2026-05-03T14:22:00");
    assert.notEqual(facts.actor, "Apex Builders LLC");
    assert.equal(facts.actor, null);
    const aliases = aliasesForBucket("building_permit");
    const index = lowercaseFieldIndex(DEKALB_HANSEN);
    assert.equal(lookupAliasRaw(index, aliases.headline), "Peachtree Kitchen Tenant Finish");
    assert.equal(lookupAliasRaw(index, aliases.identifier), "B2026-8821");
    assert.equal(lookupAliasRaw(index, aliases.status), "Issued");
    assert.equal(lookupAliasRaw(index, aliases.kind), "Restaurant");
    assert.equal(lookupAliasRaw(index, aliases.actor), null);
  });

  it("building_permits: permit number, issued_date, latest_status — not report_date", () => {
    const facts = officialFacts(BUILDING_PERMITS);
    assert.equal(facts.identifier, "BP-2026-1001");
    assert.equal(facts.status, "Issued");
    assert.equal(facts.issued, "2026-04-09");
    assert.equal(officialCardDate(BUILDING_PERMITS, "building_permit"), "2026-04-09");
  });

  it("abc_licenses report_date is provenance, never a card or opening date", () => {
    assert.equal(isProvenanceDateKey("report_date"), true);
    assert.equal(isProvenanceDateKey("abc_export_report_date"), true);
    assert.equal(isProvenanceDateKey("scraped_at"), true);
    assert.equal(isProvenanceDateKey("issue_date"), false);
    assert.equal(isFirstSalesDateKey("outlet_first_sales_date"), true);
    assert.equal(isFirstSalesDateKey("outlet_permit_issue_date"), false);
    assert.equal(officialDateAliases("alcohol_license").includes("report_date"), false);
    assert.equal(officialDateAliases("business_license").includes("scraped_at"), false);
    assert.equal(
      officialDateAliases("business_license").includes("outlet_first_sales_date"),
      false
    );
    assert.equal(officialFacts(ABC_LICENSES).issued, null);
    assert.equal(officialCardDate(ABC_LICENSES, "alcohol_license"), null);
  });

  it("live TX/GA sources land on the official buckets", () => {
    assert.equal(bucketForSource("tx_tabc_license"), "alcohol_license");
    assert.equal(bucketForSource("tx_tabc_pending"), "alcohol_license");
    assert.equal(bucketForSource("tx_sales_tax"), "business_license");
    assert.equal(bucketForSource("ga_healthspace_inspections"), "health_permit");
    assert.equal(bucketForSource("atlanta_accela"), "building_permit");
    assert.equal(bucketForSource("dekalb_hansen_building_fs"), "building_permit");
    assert.equal(bucketForSource("building_permits"), "building_permit");
    assert.equal(bucketForSource("abc_licenses"), "alcohol_license");
  });
});

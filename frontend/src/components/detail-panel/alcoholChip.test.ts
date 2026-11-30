import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  alcoholChipFields,
  isRottingGuid,
  normalizeAlcoholStatus,
} from "@/components/detail-panel/alcoholChip";
import { officialAbcFields } from "@/components/detail-panel/officialAbc";
import {
  isIndianaAtcRecord,
  isIndianaMyLicenseDetailsUrl,
  indianaMyLicenseSearchHref,
  withHubOmit,
} from "@/components/detail-panel/indianaAtc";
import { sourceLabel, sourceRecordUrl } from "@/components/detail-panel/sourceUrls";

/** CA ABC granted row — `license_number` / `primary_owner` / `issue_date`. */
const CA_GRANTED = {
  status: "ACTIVE",
  license_number: "671805",
  license_type: "41",
  primary_owner: "HUACHANG99",
  dba: "YAMA HOUSE",
  issue_date: "12-May-2026",
  expiration_date: "31-May-2027",
};

/** CA ABC pending application — `file_number` until a licence exists. */
const CA_PENDING = {
  status: "PENDING",
  file_number: "00678235",
  license_type: "41 - On-Sale Beer & Wine restaurant (Type 41)",
  primary_owner: "TNJ WORLD FOODS LLC",
  applied_date: "09-APR-2026",
};

/** Live MyLicense Ale Emporium keys from PR #110. */
const IN_MYLICENSE = {
  legal_name: "AEAvon, LLC",
  doing_business_as_name: "Ale Emporium Avon",
  permit_code: "RR3240583",
  permit_type: "Beer Wine & Liquor - Restaurant (210-1)",
  status: "Active",
  issued: "1/23/2024",
  expiration: "1/23/2027",
  renewed: "2/10/2026",
  state: "IN",
  agency: "Indiana Alcohol and Tobacco Commission",
  jurisdiction: "Hendricks County, IN",
  source_portal: "mylicense.in.gov",
  source_url: "https://mylicense.in.gov/everification/Search.aspx?facility=Y",
  personnel: [
    { name: "KASEY LEONARD", position: "Manager", start_date: "12/15/2025" },
  ],
};

/** ATC local-board PDF — disposition only, no status. */
const IN_ATC_NEW = {
  permit_code: "RR2943552",
  permit_type: "New",
  disposition: "New Application",
  legal_name: "Flower Child",
  doing_business_as_name: "Flower Child",
  hearing_period: "2026-04-01",
  source_url: "https://www.in.gov/atc/local-board-hearings/",
  source_portal: "indiana_atc_local_board",
  jurisdiction: "indiana",
};

const IN_ATC_TRANSFER = {
  ...IN_ATC_NEW,
  disposition: "Transfer Pending",
  source_url: "https://www.in.gov/dA/2b9bdb5675/2026.4-LB.pdf?language_id=1",
};

describe("alcohol chip aliases (FM-IN-059)", () => {
  it("CA ABC granted: primary_owner, dba, license_number, license_type, Active, issue_date", () => {
    const chip = alcoholChipFields(CA_GRANTED);
    assert.equal(chip.entity, "HUACHANG99");
    assert.equal(chip.dba, "YAMA HOUSE");
    assert.equal(chip.licenseNumber, "671805");
    assert.equal(chip.licenseType, "41");
    assert.equal(chip.status, "Active");
    assert.equal(chip.issued, "12-May-2026");
    assert.equal(chip.expiration, "31-May-2027");
    assert.equal(chip.renewed, null);
    assert.equal(chip.personnel.length, 0);
    assert.equal(isIndianaAtcRecord(CA_GRANTED), false);
    assert.equal(sourceLabel("abc_licenses", { ...CA_GRANTED, state: "CA" }), "California ABC");
  });

  it("CA ABC pending: file_number, Pending, applied_date as issued", () => {
    const chip = alcoholChipFields(CA_PENDING);
    assert.equal(chip.entity, "TNJ WORLD FOODS LLC");
    assert.equal(chip.licenseNumber, "00678235");
    assert.equal(chip.licenseType, "41 - On-Sale Beer & Wine restaurant (Type 41)");
    assert.equal(chip.status, "Pending");
    assert.equal(chip.issued, "09-APR-2026");
    assert.equal(chip.renewed, null);
  });

  it("IN MyLicense: legal_name, doing_business_as_name, permit_code, permit_type, renewed, people", () => {
    const chip = alcoholChipFields(IN_MYLICENSE);
    const official = officialAbcFields(IN_MYLICENSE);
    assert.equal(chip.entity, "AEAvon, LLC");
    assert.equal(chip.dba, "Ale Emporium Avon");
    assert.equal(chip.licenseNumber, "RR3240583");
    assert.equal(chip.licenseType, "Beer Wine & Liquor - Restaurant (210-1)");
    assert.equal(chip.status, "Active");
    assert.equal(chip.issued, "1/23/2024");
    assert.equal(chip.expiration, "1/23/2027");
    assert.equal(chip.renewed, "2/10/2026");
    assert.equal(chip.personnel[0]?.name, "KASEY LEONARD");
    assert.equal(chip.personnel[0]?.position, "Manager");
    assert.equal(chip.personnel[0]?.startDate, "12/15/2025");
    assert.equal(official.entity, chip.entity);
    assert.equal(official.licenseNumber, chip.licenseNumber);
    assert.equal(isIndianaAtcRecord(IN_MYLICENSE), true);
    assert.notEqual(sourceLabel("abc_licenses", IN_MYLICENSE), "California ABC");
    assert.equal(
      sourceLabel("abc_licenses", IN_MYLICENSE),
      "Indiana Alcohol and Tobacco Commission"
    );
  });

  it("IN ATC PDF: disposition New Application → Pending; type New is not type", () => {
    const chip = alcoholChipFields(IN_ATC_NEW);
    assert.equal(chip.entity, "Flower Child");
    assert.equal(chip.dba, "Flower Child");
    assert.equal(chip.licenseNumber, "RR2943552");
    assert.equal(chip.licenseType, null);
    assert.equal(chip.status, "Pending");
    assert.equal(chip.issued, null);
    assert.equal(chip.renewed, null);
    assert.equal(isIndianaAtcRecord(IN_ATC_NEW), true);
    assert.equal(sourceLabel("abc_licenses", IN_ATC_NEW), "Indiana ATC");
    assert.equal(sourceRecordUrl("abc_licenses", IN_ATC_NEW), null);
  });

  it("IN ATC PDF: Transfer Pending → Transfer; live PDF stays the href", () => {
    const chip = alcoholChipFields(IN_ATC_TRANSFER);
    assert.equal(chip.status, "Transfer");
    assert.equal(chip.licenseType, null);
    assert.equal(
      sourceRecordUrl("abc_licenses", IN_ATC_TRANSFER),
      IN_ATC_TRANSFER.source_url
    );
  });

  it("reads legalname and exp aliases", () => {
    const chip = alcoholChipFields({
      legalname: "214-26 BAYSIDE LLC",
      exp: "2027-01-01",
      status: "In Escrow",
    });

    assert.equal(chip.entity, "214-26 BAYSIDE LLC");
    assert.equal(chip.expiration, "2027-01-01");
    assert.equal(chip.status, "In Escrow");
  });

  it("tx_tabc_license: permit_or_license_number over license_id GUID; source_event_date", () => {
    const chip = alcoholChipFields({
      permit_or_license_number: "MB123456",
      license_id: "2130e38f-adc2-406a-a1ac-f42e3d3e546f",
      license_type: "Mixed Beverage Permit",
      status: "Active",
      source_event_date: "2026-05-12",
      report_date: "2026-08-17",
    });

    assert.equal(chip.licenseNumber, "MB123456");
    assert.equal(chip.licenseType, "Mixed Beverage Permit");
    assert.equal(chip.status, "Active");
    assert.equal(chip.issued, "2026-05-12");
  });

  it("tx_tabc_pending: application_id is a licence number when no permit yet", () => {
    const chip = alcoholChipFields({
      application_id: "APP-88912",
      license_type: "Wine and Malt Beverage Retailer's Permit",
      status: "Pending",
      source_event_date: "2026-07-02",
    });

    assert.equal(chip.licenseNumber, "APP-88912");
    assert.equal(chip.status, "Pending");
    assert.equal(chip.issued, "2026-07-02");
  });

  it("TABC Accela: record number, dba/business name, record status, date", () => {
    const chip = alcoholChipFields({
      date: "06/12/2026",
      "record number": "LBDRST-DAV-2600172",
      "record status": "Active",
      "rlps record type": "Restaurant License",
      "dba/business name": "PennePazze",
      "expiration date": "06/12/2027",
    });

    assert.equal(chip.entity, "PennePazze");
    assert.equal(chip.dba, "PennePazze");
    assert.equal(chip.licenseNumber, "LBDRST-DAV-2600172");
    assert.equal(chip.licenseType, "Restaurant License");
    assert.equal(chip.status, "Active");
    assert.equal(chip.issued, "06/12/2026");
    assert.equal(chip.expiration, "06/12/2027");
  });

  it("does not infer Active from issued alone", () => {
    const chip = alcoholChipFields({
      permit_code: "RR1",
      issued: "1/23/2024",
    });

    assert.equal(chip.issued, "1/23/2024");
    assert.equal(chip.status, null);
  });

  it("never uses a Details.aspx GUID as license #", () => {
    const guid = "2130e38f-adc2-406a-a1ac-f42e3d3e546f";
    assert.equal(isRottingGuid(guid), true);

    const chip = alcoholChipFields({
      license_number: guid,
      file_number: "00674164",
    });

    assert.equal(chip.licenseNumber, "00674164");
    assert.equal(
      alcoholChipFields({ license_number: guid }).licenseNumber,
      null
    );
  });

  it("omits Search.aspx and Details.aspx?result= as the record href", () => {
    const search = IN_MYLICENSE.source_url;

    const details =
      "https://mylicense.in.gov/everification/Details.aspx?result=2130e38f-adc2-406a-a1ac-f42e3d3e546f";

    assert.equal(indianaMyLicenseSearchHref(search), search);
    assert.equal(isIndianaMyLicenseDetailsUrl(details), true);
    assert.equal(withHubOmit(search, IN_MYLICENSE), null);
    assert.equal(withHubOmit(details, IN_MYLICENSE), null);
    assert.equal(sourceRecordUrl("abc_licenses", IN_MYLICENSE), null);
  });

  it("MyLicense portal / state IN is Indiana even without RR######", () => {
    const row = {
      source_portal: "mylicense.in.gov",
      state: "IN",
      legal_name: "Example LLC",
    };

    assert.equal(isIndianaAtcRecord(row), true);
    assert.notEqual(sourceLabel("abc_licenses", row), "California ABC");
  });
});

describe("normalizeAlcoholStatus", () => {
  it("maps the shared vocabulary", () => {
    assert.equal(normalizeAlcoholStatus("ACTIVE"), "Active");
    assert.equal(normalizeAlcoholStatus("Active"), "Active");
    assert.equal(normalizeAlcoholStatus("In Escrow"), "In Escrow");
    assert.equal(normalizeAlcoholStatus("escrow"), "In Escrow");
    assert.equal(normalizeAlcoholStatus("PENDING"), "Pending");
    assert.equal(normalizeAlcoholStatus("Pending Application"), "Pending");
    assert.equal(normalizeAlcoholStatus("New Application"), "Pending");
    assert.equal(normalizeAlcoholStatus("New"), "Pending");
    assert.equal(normalizeAlcoholStatus("Transfer Pending"), "Transfer");
    assert.equal(normalizeAlcoholStatus("transfer"), "Transfer");
  });

  it("does not turn an issued date into a status", () => {
    assert.equal(normalizeAlcoholStatus("1/23/2024"), "1/23/2024");
    assert.equal(normalizeAlcoholStatus(null), null);
  });
});

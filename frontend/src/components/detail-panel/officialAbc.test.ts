import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  officialAbcAddressLine,
  officialAbcFields,
} from "@/components/detail-panel/officialAbc";
import { abcLicenseDates } from "@/components/detail-panel/evidenceDates";
import {
  indianaMyLicenseSearchHref,
  isIndianaAtcRecord,
  isIndianaMyLicenseDetailsUrl,
  isIndianaMyLicenseSearchUrl,
  withHubOmit,
} from "@/components/detail-panel/indianaAtc";
import {
  resolvedPublicRecordUrl,
  sourceRecordUrl,
} from "@/components/detail-panel/sourceUrls";
import { alcoholRecordIdentifier } from "@/lib/evidence-identifiers";
import {
  aliasesForBucket,
  lookupAliasRaw,
  lowercaseFieldIndex,
} from "@/components/detail-panel/evidenceSourceBuckets";

/**
 * Live `restaurant_evidence_prod` raw_data for id 2130e38f-adc2-406a-a1ac-f42e3d3e546f
 * (source=abc_licenses, restaurant_id dd5070d7-f8f8-4151-9a65-60ad6b0ff7fa).
 */
const ALE_EMPORIUM = {
  city: "Avon",
  found: true,
  state: "IN",
  agency: "Indiana Alcohol and Tobacco Commission",
  county: "Hendricks",
  issued: "1/23/2024",
  status: "Active",
  address: "7510 Beechwood Centre Road",
  permits: [
    {
      zip: "46123",
      city: "Avon",
      issued: "1/23/2024",
      method: "Application",
      status: "Active",
      street: "7510 Beechwood Centre Road",
      secondary: "No Carryout",
      expiration: "1/23/2027",
      legal_name: "AEAvon, LLC",
      permit_code: "RR3240583",
      permit_type: "Beer Wine & Liquor - Restaurant (210-1)",
      date_this_status: "2/10/2026",
      doing_business_as_name: "Ale Emporium Avon",
    },
    {
      zip: "46123",
      city: "Avon",
      issued: "1/23/2024",
      method: "Application",
      status: "Underlying",
      street: "7510 Beechwood Centre Road",
      expiration: "1/23/2025",
      legal_name: "AEAvon, LLC",
      permit_code: "RR3240582",
      permit_type: "Beer & Wine Retailer - Restaurant",
      date_this_status: "1/23/2024",
      doing_business_as_name: "Ale Emporium Avon",
    },
    {
      zip: "46123",
      city: "Avon",
      status: "Active",
      street: "7510 Beechwood Centre Road",
      legal_name: "AEAvon, LLC",
      permit_code: "GR3231874",
      permit_type: "Gaming Endorsement",
      relationship: "Same Licensee",
      doing_business_as_name: "Ale Emporium Avon",
    },
  ],
  renewed: "2/10/2026",
  zip_code: "46123",
  personnel: [
    { name: "KASEY LEONARD", position: "Manager", start_date: "12/15/2025" },
    { name: "Herman D Perryman", position: "Partner", start_date: "11/22/2023" },
    { name: "Marc Luros", position: "Partner", start_date: "11/22/2023" },
    { name: "Michael S Baun", position: "Partner", start_date: "11/22/2023" },
    { name: "Tony Kwiatkowski", position: "Partner", start_date: "11/22/2023" },
  ],
  secondary: "No Carryout",
  expiration: "1/23/2027",
  legal_name: "AEAvon, LLC",
  source_url: "https://mylicense.in.gov/everification/Search.aspx?facility=Y",
  disposition: "Application",
  permit_code: "RR3240583",
  permit_type: "Beer Wine & Liquor - Restaurant (210-1)",
  escrow_years: [
    { end: "01/23/2025", year: 1, start: "01/23/2024" },
    { end: "01/23/2026", year: 2, start: "01/23/2025" },
  ],
  jurisdiction: "Hendricks County, IN",
  source_portal: "mylicense.in.gov",
  board_hearings: [
    {
      time: "10:00 AM",
      result: "Approved",
      event_date: "1/6/2026",
      description: "Commission Meeting",
    },
  ],
  date_this_status: "2/10/2026",
  doing_business_as_name: "Ale Emporium Avon",
  details_confirmed_rr3240583: true,
};

describe("official/ABC MyLicense fields (FM-IN-055)", () => {
  it("maps only the live Ale Emporium keys", () => {
    const fields = officialAbcFields(ALE_EMPORIUM);
    assert.equal(fields.entity, "AEAvon, LLC");
    assert.equal(fields.dba, "Ale Emporium Avon");
    assert.equal(fields.licenseNumber, "RR3240583");
    assert.equal(fields.licenseType, "Beer Wine & Liquor - Restaurant (210-1)");
    assert.equal(fields.issued, "1/23/2024");
    assert.equal(fields.expiration, "1/23/2027");
    assert.equal(fields.renewed, "2/10/2026");
    assert.equal(fields.status, "Active");
    assert.equal(fields.personnel.length, 5);
    assert.equal(fields.personnel[0]?.name, "KASEY LEONARD");
    assert.equal(fields.personnel[0]?.position, "Manager");
    assert.equal(fields.personnel[0]?.startDate, "12/15/2025");
    assert.deepEqual(
      fields.relatedPermits.map((permit) => permit.permitCode),
      ["RR3240582", "GR3231874"]
    );
    assert.equal(fields.relatedPermits[0]?.permitType, "Beer & Wine Retailer - Restaurant");
    assert.equal(fields.relatedPermits[0]?.status, "Underlying");
    assert.equal(fields.relatedPermits[1]?.permitType, "Gaming Endorsement");
    assert.equal(fields.boardHearings[0]?.eventDate, "1/6/2026");
    assert.equal(fields.boardHearings[0]?.result, "Approved");
    assert.equal(fields.boardHearings[0]?.description, "Commission Meeting");
    assert.equal(fields.escrowYears.length, 2);
    assert.equal(fields.dateThisStatus, "2/10/2026");
    assert.equal(fields.agency, "Indiana Alcohol and Tobacco Commission");
    assert.equal(fields.sourcePortal, "mylicense.in.gov");
    assert.equal(fields.jurisdiction, "Hendricks County, IN");
    assert.equal(
      officialAbcAddressLine(fields),
      "7510 Beechwood Centre Road, Avon IN 46123"
    );
    assert.equal(alcoholRecordIdentifier(ALE_EMPORIUM), "RR3240583");
    assert.equal(isIndianaAtcRecord(ALE_EMPORIUM), true);
  });

  it("does not invent a license number from details_confirmed_* or other keys", () => {
    const hinted = officialAbcFields({
      status: "Active",
      details_confirmed_rr3240583: true,
      source_url: ALE_EMPORIUM.source_url,
    });

    assert.equal(hinted.licenseNumber, null);
    assert.equal(hinted.entity, null);
  });

  it("reads issued / expiration / renewed as licence dates", () => {
    const dates = abcLicenseDates(ALE_EMPORIUM, false);
    assert.equal(dates.issueDate, "1/23/2024");
    assert.equal(dates.expirationDate, "1/23/2027");
    assert.equal(dates.renewedDate, "2/10/2026");
    assert.equal(dates.bestDate, "1/23/2024");
    assert.equal(dates.dateLabel, "issued");
  });

  it("does not present Search.aspx as a permit details link", () => {
    assert.equal(isIndianaMyLicenseSearchUrl(ALE_EMPORIUM.source_url), true);
    assert.equal(indianaMyLicenseSearchHref(ALE_EMPORIUM.source_url), ALE_EMPORIUM.source_url);
    assert.equal(withHubOmit(ALE_EMPORIUM.source_url, ALE_EMPORIUM), null);
    assert.equal(sourceRecordUrl("abc_licenses", ALE_EMPORIUM), null);
    assert.equal(
      resolvedPublicRecordUrl("abc_licenses", ALE_EMPORIUM, [ALE_EMPORIUM.source_url]),
      null
    );
  });

  it("never treats or reconstructs an expiring Details.aspx GUID as the href", () => {
    const minted =
      "https://mylicense.in.gov/everification/Details.aspx?result=2130e38f-adc2-406a-a1ac-f42e3d3e546f";

    assert.equal(isIndianaMyLicenseDetailsUrl(minted), true);
    assert.equal(withHubOmit(minted, ALE_EMPORIUM), null);
    assert.equal(
      withHubOmit(ALE_EMPORIUM.source_url, {
        ...ALE_EMPORIUM,
        source_dataset: minted,
      }),
      null
    );
    const href = sourceRecordUrl("abc_licenses", ALE_EMPORIUM) ?? "";
    assert.equal(/Details\.aspx\?result=/i.test(href), false);
  });

  it("still renders when optional official fields are missing", () => {
    const sparse = officialAbcFields({ status: "Active", permit_code: "RR1" });
    assert.equal(sparse.entity, null);
    assert.equal(sparse.dba, null);
    assert.equal(sparse.licenseNumber, "RR1");
    assert.equal(sparse.licenseType, null);
    assert.equal(sparse.issued, null);
    assert.equal(sparse.personnel.length, 0);
    assert.equal(sparse.relatedPermits.length, 0);
    assert.equal(sparse.boardHearings.length, 0);
    assert.equal(sparse.status, "Active");
  });

  it("bucketed aliases resolve the live MyLicense keys", () => {
    const aliases = aliasesForBucket("alcohol_license");
    const index = lowercaseFieldIndex(ALE_EMPORIUM);
    assert.equal(lookupAliasRaw(index, aliases.headline), "Ale Emporium Avon");
    assert.equal(lookupAliasRaw(index, aliases.identifier), "RR3240583");
    assert.equal(lookupAliasRaw(index, aliases.status), "Active");
    assert.equal(lookupAliasRaw(index, aliases.kind), "Beer Wine & Liquor - Restaurant (210-1)");
    assert.equal(lookupAliasRaw(index, aliases.date), "1/23/2024");
  });

  it("still maps Ale Emporium after chip aliases (FM-IN-059)", () => {
    const fields = officialAbcFields(ALE_EMPORIUM);
    assert.equal(fields.entity, "AEAvon, LLC");
    assert.equal(fields.dba, "Ale Emporium Avon");
    assert.equal(fields.licenseNumber, "RR3240583");
    assert.equal(fields.licenseType, "Beer Wine & Liquor - Restaurant (210-1)");
    assert.equal(fields.status, "Active");
    assert.equal(fields.renewed, "2/10/2026");
    assert.equal(fields.personnel.length, 5);
    assert.equal(fields.relatedPermits.length, 2);
    assert.equal(fields.boardHearings.length, 1);
    assert.equal(fields.escrowYears.length, 2);
  });
});

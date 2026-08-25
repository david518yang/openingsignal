import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { officialAbcFields } from "@/components/detail-panel/officialAbc";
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
 * Verbatim Ale Emporium Avon `restaurant_evidence_prod` raw_data
 * (id 2130e38f-…, restaurant_id dd5070d7-…, source=abc_licenses).
 * Nested `permits[]` / escrow / board omitted — the card reads the parent.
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
  source_portal: "mylicense.in.gov",
  doing_business_as_name: "Ale Emporium Avon",
};

describe("official/ABC MyLicense fields (FM-IN-055)", () => {
  it("maps the live Ale Emporium keys onto card fields", () => {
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
    assert.equal(fields.personnel[1]?.name, "Herman D Perryman");
    assert.equal(fields.personnel[1]?.position, "Partner");
    assert.equal(alcoholRecordIdentifier(ALE_EMPORIUM), "RR3240583");
    assert.equal(isIndianaAtcRecord(ALE_EMPORIUM), true);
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
    const minted = "https://mylicense.in.gov/everification/Details.aspx?result=2130e38f-adc2-406a-a1ac-f42e3d3e546f";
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
});

import test from "node:test";
import assert from "node:assert/strict";
import { fbnFilingDetails } from "@/components/detail-panel/fbnFilingDetails";
import { sourceRecordUrl, sourceLabel } from "@/components/detail-panel/sourceUrls";

test("Colorado trade-name evidence shows the matched lead's filing fields without linking the feed", () => {
  const raw = {
    source_portal: "co_sos_trade_name",
    source_url: "https://data.colorado.gov/resource/u7sb-g482.json",
    trade_name: "Miya Moon",
    legal_name: "Honey Pig Cafe 4 LLC",
    mastertradenameid: "20261043608",
    effectivedate: "2026-01-12",
    address: "6365 E Hampden Ave Ste 101",
    status: "success",
  };

  const card = fbnFilingDetails(raw);
  assert.equal(card.title, "Colorado Trade Name Filing");
  assert.equal(card.businessName, "Miya Moon");
  assert.equal(card.registrant, "Honey Pig Cafe 4 LLC");
  assert.equal(card.registrantLabel, "Registrant");
  assert.equal(card.filingNumber, "20261043608");
  assert.equal(card.date, "2026-01-12");
  assert.equal(card.status, null); // A successful scrape is not a filing status.
  assert.equal(sourceRecordUrl("fbn_filing", raw), null);
});

test("LA County FBN fields remain readable", () => {
  const card = fbnFilingDetails({ la_county_fbn: {
    business_name: "Example Cafe", filing_number: "20261234",
    registered_owner: "Example LLC", filed_date: "2026-03-01", status: "filed",
  }});

  assert.equal(card.businessName, "Example Cafe");
  assert.equal(card.registrantLabel, "Owner");
  assert.equal(card.status, "filed");
});

test("raw feed URLs do not displace a usable per-record destination", () => {
  assert.equal(sourceRecordUrl("business_license", {
    source_url: "https://data.example.gov/resource/abcd-1234.json",
    source_portal_url: "https://city.gov/records/123",
  }), "https://city.gov/records/123");
});

test("Colorado trade-name issuer overrides the legacy County Clerk DBA stamp", () => {
  for (const source_portal of ["co_sos", "co_sos_html", "co_sos_trade_name"]) {
    assert.equal(sourceLabel("fbn_filing", {source_portal, agency: "County Clerk (DBA)"}), "Colorado Secretary of State");
  }

  assert.equal(sourceLabel("fbn_filing", {catalog_key: "co_sos_trade_names", agency: "County Clerk (DBA)"}), "Colorado Secretary of State");
  assert.equal(sourceLabel("fbn_filing", {source_portal: "la_county_fbn", agency: "County Clerk (DBA)"}), "County Clerk (DBA)");
  assert.equal(sourceLabel("fbn_filing", {}), "LA County FBN");
});

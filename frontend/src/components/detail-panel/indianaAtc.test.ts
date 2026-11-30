import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  formatHearingPeriod,
  indianaAtcAddress,
  indianaAtcDispositionLabel,
  indianaAtcTimelineDetail,
  indianaMyLicenseSearchHref,
  isFakeCaAbcLookupUrl,
  isIndianaAtcHubUrl,
  isIndianaAtcRecord,
  isIndianaMyLicenseDetailsUrl,
  isIndianaMyLicenseSearchUrl,
  withHubOmit,
} from "@/components/detail-panel/indianaAtc";
import {
  abcLicenseUrl,
  resolvedPublicRecordUrl,
  sourceLabel,
  sourceRecordUrl,
} from "@/components/detail-panel/sourceUrls";
import { abcLicenseDates } from "@/components/detail-panel/evidenceDates";
import { alcoholRecordIdentifier } from "@/lib/evidence-identifiers";
import { brandForSource } from "@/lib/evidence-brands";
import {
  aliasesForBucket,
  lookupAliasRaw,
  lowercaseFieldIndex,
} from "@/components/detail-panel/evidenceSourceBuckets";

/** Flower Child — the captain's 404 hub row. */
const FLOWER_CHILD = {
  found: true,
  permit_code: "RR2943552",
  permit_type: "New",
  disposition: "New Application",
  legal_name: "Flower Child",
  doing_business_as_name: "Flower Child",
  hearing_period: "2026-04-01",
  source_url: "https://www.in.gov/atc/local-board-hearings/",
  source_portal: "indiana_atc_local_board",
  jurisdiction: "indiana",
  opening_signal:
    "Indiana ATC local-board hearing 2026-04: NEW alcohol permit application RR2943552 for Flower Child at 9344 Union Place Drive, Fishers 46037",
};

const TRANSFER_PDF = {
  ...FLOWER_CHILD,
  disposition: "Transfer Pending",
  source_url: "https://www.in.gov/dA/2b9bdb5675/2026.4-LB.pdf?language_id=1",
};

describe("Indiana ATC alcohol chip (FM-OS-016)", () => {
  it("Flower Child: permit, hearing month, NEW, address; no hub href", () => {
    assert.equal(isIndianaAtcRecord(FLOWER_CHILD), true);
    assert.equal(alcoholRecordIdentifier(FLOWER_CHILD), "RR2943552");
    assert.equal(indianaAtcDispositionLabel(FLOWER_CHILD.disposition), "NEW");
    assert.equal(indianaAtcAddress(FLOWER_CHILD), "9344 Union Place Drive");
    assert.equal(formatHearingPeriod(FLOWER_CHILD.hearing_period), "April 2026");

    const dates = abcLicenseDates(FLOWER_CHILD, false);
    assert.equal(dates.hearingPeriod, "2026-04-01");
    assert.equal(dates.bestDate, "2026-04-01");
    assert.equal(dates.dateLabel, "hearing");
    assert.equal(dates.dateGrain, "month");

    assert.equal(sourceLabel("abc_licenses", FLOWER_CHILD), "Indiana ATC");
    assert.equal(sourceRecordUrl("abc_licenses", FLOWER_CHILD), null);
    assert.equal(resolvedPublicRecordUrl("abc_licenses", FLOWER_CHILD, [FLOWER_CHILD.source_url]), null);
    assert.equal(abcLicenseUrl(FLOWER_CHILD), null);
    // Never the CA ABC badge; the Indiana seal names the right regulator.
    assert.equal(brandForSource("abc_licenses", FLOWER_CHILD.source_url, FLOWER_CHILD)?.label, "Indiana ATC");
  });

  it("does not stuff RR* permits into an abc.ca.gov lookup", () => {
    const stuffed = {
      permit_code: "RR2943552",
      license_number: "RR2943552",
      hearing_period: "2026-04-01",
      source_portal: "indiana_atc_local_board",
    };

    const href = sourceRecordUrl("abc_licenses", stuffed);
    assert.equal(href, null);
    assert.equal(abcLicenseUrl(stuffed), null);
    assert.equal(sourceLabel("abc_licenses", { license_number: "RR2943552" }), "Indiana ATC");

    const fake =
      "https://www.abc.ca.gov/licensing/license-lookup/single-license/?RPTTYPE=12&LICENSE=RR2943552";

    assert.equal(isFakeCaAbcLookupUrl(fake), true);
    assert.equal(withHubOmit(fake, stuffed), null);
  });

  it("keeps a live docket PDF and shows transfer", () => {
    assert.equal(indianaAtcDispositionLabel(TRANSFER_PDF.disposition), "transfer");
    assert.equal(
      sourceRecordUrl("abc_licenses", TRANSFER_PDF),
      "https://www.in.gov/dA/2b9bdb5675/2026.4-LB.pdf?language_id=1"
    );
    assert.equal(
      resolvedPublicRecordUrl("abc_licenses", TRANSFER_PDF, [TRANSFER_PDF.source_url]),
      "https://www.in.gov/dA/2b9bdb5675/2026.4-LB.pdf?language_id=1"
    );
  });

  it("falls back to source_dataset only when source_url was a hub", () => {
    const row = {
      ...FLOWER_CHILD,
      source_dataset: "https://www.in.gov/dA/2b9bdb5675/2026.4-LB.pdf?language_id=1",
    };

    assert.equal(
      sourceRecordUrl("abc_licenses", row),
      "https://www.in.gov/dA/2b9bdb5675/2026.4-LB.pdf?language_id=1"
    );
  });

  it("omits ATC index hubs and keeps real documents", () => {
    assert.equal(isIndianaAtcHubUrl("https://www.in.gov/atc/local-board-hearings/"), true);
    assert.equal(isIndianaAtcHubUrl("https://in.gov/atc/"), true);
    assert.equal(isIndianaAtcHubUrl("https://www.in.gov/atc/local-board-information/"), true);
    assert.equal(
      isIndianaAtcHubUrl("https://www.in.gov/dA/2b9bdb5675/2026.4-LB.pdf?language_id=1"),
      false
    );
  });

  it("bucketed aliases read permit_code and hearing_period", () => {
    const aliases = aliasesForBucket("alcohol_license");
    const index = lowercaseFieldIndex(FLOWER_CHILD);
    assert.equal(lookupAliasRaw(index, aliases.identifier), "RR2943552");
    assert.equal(lookupAliasRaw(index, aliases.date), "2026-04-01");
  });

  it("timeline detail lists permit, NEW, and street", () => {
    assert.equal(
      indianaAtcTimelineDetail(FLOWER_CHILD),
      "#RR2943552 · NEW · 9344 Union Place Drive"
    );
  });

  it("does not suppress MyLicense permit_type for Indiana RR######", () => {
    assert.equal(
      indianaAtcTimelineDetail({
        permit_code: "RR3240583",
        permit_type: "Beer Wine & Liquor - Restaurant (210-1)",
        status: "Active",
        address: "7510 Beechwood Centre Road",
        source_portal: "mylicense.in.gov",
      }),
      "#RR3240583 · Beer Wine & Liquor - Restaurant (210-1) · Active · 7510 Beechwood Centre Road"
    );
  });

  it("uses the restaurant address when evidence has none", () => {
    const row = { permit_code: "RR1", hearing_period: "2026-04-01", source_portal: "indiana_atc" };
    assert.equal(indianaAtcAddress(row, "100 Main St"), "100 Main St");
  });

  it("omits generic MyLicense Search.aspx and expiring Details GUIDs", () => {
    const search = "https://mylicense.in.gov/everification/Search.aspx?facility=Y";

    const details =
      "https://mylicense.in.gov/everification/Details.aspx?result=2130e38f-adc2-406a-a1ac-f42e3d3e546f";

    assert.equal(isIndianaMyLicenseSearchUrl(search), true);
    assert.equal(indianaMyLicenseSearchHref(search), search);
    assert.equal(isIndianaMyLicenseDetailsUrl(details), true);
    assert.equal(withHubOmit(search), null);
    assert.equal(withHubOmit(details), null);
    assert.equal(isIndianaMyLicenseSearchUrl(FLOWER_CHILD.source_url), false);
  });

  it("leaves CA ABC payloads labeled California ABC with a live lookup", () => {
    const ca = { state: "CA", license_number: "671805", status: "ACTIVE", source_url: "https://www.abc.ca.gov/licensing/license-lookup/single-license/?RPTTYPE=12&LICENSE=671805" };
    assert.equal(isIndianaAtcRecord(ca), false);
    assert.equal(sourceLabel("abc_licenses", ca), "California ABC");
    assert.equal(sourceLabel("abc_licenses", null), "Alcohol Licensing");
    assert.match(sourceRecordUrl("abc_licenses", ca) ?? "", /abc\.ca\.gov/);
    assert.equal(brandForSource("abc_licenses", null, ca)?.label, "CA ABC");
    assert.equal(
      isFakeCaAbcLookupUrl(
        "https://www.abc.ca.gov/licensing/license-lookup/single-license/?RPTTYPE=12&LICENSE=671805"
      ),
      false
    );
  });
});

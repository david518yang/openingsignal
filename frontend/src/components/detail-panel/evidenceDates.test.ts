import { test, describe } from "node:test";
import assert from "node:assert/strict";

import {
  abcLicenseDates,
  firstDateValue,
  normalizeEvidenceDate,
} from "@/components/detail-panel/evidenceDates";

/**
 * Real prod payload shape, sampled 2026-08-17 from restaurant_evidence_prod
 * (source=abc_licenses). 663 rendered ABC records carried ONLY the hoisted
 * report_date / abc_export_report_date — 52.4% of rendered ABC cards were
 * undated because the bestDate chain never read those fields.
 */
const PENDING_REPORT_ONLY_LICENSE = {
  status: "PENDING",
  issue_date: null,
  lic_or_app: "APP",
  file_number: "00660071",
  type_status: "PEND",
  license_code: "41",
  license_type: "41 - On-Sale Beer & Wine restaurant (Type 41)",
  business_name: "FOOT LONG PIZZA",
  primary_owner: "TNJ WORLD FOODS LLC",
  // Hoisted onto the licence by the API route's abc_licenses flatten.
  report_date: "2026-08-17",
};

describe("abcLicenseDates", () => {
  test("Indiana schedule calendar day is a hearing, even on the first of a month", () => {
    const dates = abcLicenseDates({ status: "Pending", hearing_date: "2026-09-01", hearing_period: "2026-09-01" }, true);
    assert.equal(dates.bestDate, "2026-09-01");
    assert.equal(dates.dateLabel, "hearing");
    assert.equal(dates.dateGrain, "day");
    assert.equal(dates.applicationDate, null);
  });

  test("a typed hearing event is never mislabeled as a filing", () => {
    const dates = abcLicenseDates({ source_event_date_type: "scheduled_hearing", source_event_date: "2026-09-15" }, true);
    assert.equal(dates.dateLabel, "hearing");
    assert.equal(dates.applicationDate, null);
    assert.equal(dates.labeledDate, "2026-09-15");
  });

  // These two cases previously asserted that report_date dated the card and
  // labeled it "reported". David, 2026-08-18: report_date is the day ABC
  // published the bulk CSV — the morning we pulled it — so a licence pending
  // since April read as filed this morning, inverting the only judgement the
  // card supports. Seapot (file 00678235) was PENDING from 09-APR-2026 and
  // rendered 2026-08-17. The real date is ABC's "Status Date", read off the
  // single-licence page into `application_status_date`.
  test("report_date does NOT date a licence — an undated licence stays undated", () => {
    const dates = abcLicenseDates(PENDING_REPORT_ONLY_LICENSE, true);
    assert.equal(dates.bestDate, null);
    assert.equal(dates.dateLabel, null);
    assert.equal(dates.labeledDate, null);
    // Still exposed as provenance, just never as the licence's own date.
    assert.equal(dates.reportDate, "2026-08-17");
  });

  test("abc_export_report_date does not date a licence either", () => {
    const dates = abcLicenseDates(
      { status: "PENDING", abc_export_report_date: "2026-08-10" },
      true
    );

    assert.equal(dates.bestDate, null);
    assert.equal(dates.dateLabel, null);
    assert.equal(dates.reportDate, "2026-08-10");
  });

  test("a pending licence dates from ABC's Status Date", () => {
    // The Seapot payload as it reads after the backend detail-merge fix.
    const dates = abcLicenseDates(
      {
        status: "PENDING",
        business_name: "SEAPOT",
        file_number: "00678235",
        application_status_date: "09-APR-2026",
        report_date: "2026-08-17",
      },
      true
    );

    assert.equal(dates.bestDate, "2026-04-09");
    assert.equal(dates.dateLabel, "pending since");
    assert.equal(dates.labeledDate, "2026-04-09");
  });

  test("an issued licence still leads with its issue date", () => {
    const dates = abcLicenseDates(
      {
        status: "ACTIVE",
        issue_date: "12-May-2026",
        application_status_date: "09-APR-2026",
        report_date: "2026-08-17",
      },
      false
    );

    assert.equal(dates.dateLabel, "issued");
    assert.equal(dates.bestDate, "2026-05-12");
  });

  test("report_date NEVER outranks a real licence date", () => {
    const issued = abcLicenseDates(
      { status: "ACTIVE", issue_date: "12-May-2026", report_date: "2026-08-17" },
      false
    );

    assert.equal(issued.bestDate, "2026-05-12");
    assert.equal(issued.dateLabel, "issued");
    assert.equal(issued.labeledDate, "2026-05-12");

    const filed = abcLicenseDates(
      { status: "PENDING", applied_date: "2026-07-01", report_date: "2026-08-17" },
      true
    );

    assert.equal(filed.bestDate, "2026-07-01");
    assert.equal(filed.dateLabel, "filed");
    assert.equal(filed.labeledDate, "2026-07-01");
  });

  test("granted licence keeps issued label; pending with issue_date stays filed", () => {
    const granted = abcLicenseDates({ issue_date: "2026-03-04" }, false);
    assert.equal(granted.dateLabel, "issued");
    // Pending action on a granted licence: existing behavior labels the
    // issue date as the filing anchor rather than claiming issuance.
    const pendingWithIssue = abcLicenseDates({ issue_date: "2026-03-04" }, true);
    assert.equal(pendingWithIssue.dateLabel, "filed");
    assert.equal(pendingWithIssue.labeledDate, "2026-03-04");
  });

  test("hearing_period dates an Indiana ATC row as a month, not a fake day", () => {
    const dates = abcLicenseDates(
      { permit_code: "RR2943552", hearing_period: "2026-04-01" },
      false
    );

    assert.equal(dates.bestDate, "2026-04-01");
    assert.equal(dates.dateLabel, "hearing");
    assert.equal(dates.dateGrain, "month");
    assert.equal(dates.labeledDate, "2026-04-01");
  });

  test("fully undated licence yields no date and no label", () => {
    const dates = abcLicenseDates({ status: "PENDING" }, true);
    assert.equal(dates.bestDate, null);
    assert.equal(dates.dateLabel, null);
    assert.equal(dates.labeledDate, null);
  });

  test("Indiana MyLicense issued / expiration / renewed keys date the card", () => {
    const dates = abcLicenseDates(
      {
        status: "Active",
        issued: "1/23/2024",
        expiration: "1/23/2027",
        renewed: "2/10/2026",
        permit_code: "RR3240583",
      },
      false
    );

    assert.equal(dates.issueDate, "1/23/2024");
    assert.equal(dates.expirationDate, "1/23/2027");
    assert.equal(dates.renewedDate, "2/10/2026");
    assert.equal(dates.bestDate, "1/23/2024");
    assert.equal(dates.dateLabel, "issued");
  });
});

describe("date normalization (moved from EvidenceFeed)", () => {
  test("ABC's DD-MMM-YYYY form normalizes to ISO", () => {
    assert.equal(normalizeEvidenceDate("3-JUN-2026"), "2026-06-03");
    assert.equal(normalizeEvidenceDate("17-SEPT-2025"), "2025-09-17");
  });

  test("garbage and empty values are rejected", () => {
    assert.equal(normalizeEvidenceDate("not a date"), null);
    assert.equal(normalizeEvidenceDate(""), null);
    assert.equal(normalizeEvidenceDate(null), null);
  });

  test("firstDateValue returns the first parseable value", () => {
    assert.equal(firstDateValue(null, "nope", "2026-08-01", "2026-01-01"), "2026-08-01");
  });
});

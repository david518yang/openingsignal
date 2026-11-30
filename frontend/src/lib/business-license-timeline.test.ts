import assert from "node:assert/strict";
import { test } from "node:test";
import { businessLicenseTimelineEvent } from "@/lib/business-license-timeline";

const now = Date.parse("2026-09-11T12:00:00Z");

// A human-readable record page. Raw Socrata `/resource/*.json` API URLs are not
// customer links (customerSourceUrl, #207); see the last test in this file.
const url = "https://onestopapp.nola.gov/Redirect.aspx?SearchString=417025";
const jsonApiUrl = "https://data.nola.gov/resource/abc4-h3u3.json?licid=417025";

test("dated pending filing links to its real record without claiming a completed license", () => {
  const event = businessLicenseTimelineEvent({ source_event_date: "2026-09-01", currentstatus: "Pending", application_number: "417025", source_record_url: url }, now);
  assert.equal(event?.href, url);
  assert.equal(event?.date, "2026-09-01");
  assert.equal(event?.label, "Business Application Filed");
  assert.equal(event?.status, "pending");
  assert.match(event?.detail ?? "", /#417025/);
});

test("stored source_url and url aliases provide genuine clickthrough", () => {
  for (const key of ["source_url", "url"]) {
    assert.equal(businessLicenseTimelineEvent({ application_number: "417025", [key]: url }, now)?.href, url);
  }
});

test("issued license remains completed even when source retains its application number", () => {
  const event = businessLicenseTimelineEvent({ status: "Issued", application_number: "417025", source_event_date: "2026-09-02", license_number: "123" }, now);
  assert.equal(event?.status, "completed");
  assert.equal(event?.label, "Business License");
  assert.equal(event?.href, undefined);
});

test("undated pending filings do not invent an issue date or URL", () => {
  const event = businessLicenseTimelineEvent({ application_number: "417025" }, now);
  assert.equal(event?.date, "Filed");
  assert.equal(event?.status, "pending");
  assert.equal(event?.href, undefined);
});

test("missing evidence does not produce an event", () => {
  assert.equal(businessLicenseTimelineEvent(undefined, now), null);
  assert.equal(businessLicenseTimelineEvent({}, now), null);
});

test("NOLA Application Filed shows the public application number ahead of an internal license id", () => {
  const event = businessLicenseTimelineEvent({ status: "Application Filed", license_id: "416577", application_number: "2619246", source_event_date: "2026-09-01", url }, now);
  assert.equal(event?.status, "pending");
  assert.equal(event?.label, "Business Application Filed");
  assert.match(event?.detail ?? "", /#2619246/);
  assert.doesNotMatch(event?.detail ?? "", /416577/);
  assert.equal(event?.date, "2026-09-01");
  assert.equal(event?.href, url);
  assert.equal(businessLicenseTimelineEvent({ status: "Application Filed", license_number: "legacy", application_number: "2619246", source_event_date: "2026-09-01" }, now)?.status, "pending");
});

test("terminal status is not made pending by a retained application number", () => {
  for (const status of ["Denied", "Revoked", "Withdrawn", "Cancelled", "Expired", "Closed"]) {
    assert.notEqual(businessLicenseTimelineEvent({ status, application_number: "2619246", source_event_date: "2026-09-01" }, now)?.status, "pending");
  }
});

test("a raw open-data JSON API URL is not offered as the record link", () => {
  const event = businessLicenseTimelineEvent({ application_number: "417025", source_event_date: "2026-09-01", source_record_url: jsonApiUrl }, now);
  assert.equal(event?.status, "pending");
  assert.equal(event?.href, undefined);
});

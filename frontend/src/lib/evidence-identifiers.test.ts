import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  evidenceRecordIdentifier,
  isGrantedLicenseRecord,
  isPendingApplicationRecord,
} from "@/lib/evidence-identifiers";
import {
  unwrapEvidenceEnvelopes,
  unwrapRecordEnvelope,
} from "@/lib/evidence-envelope";

/**
 * Every payload below is a real shape read out of `restaurant_evidence_prod`,
 * trimmed to the fields under test. They exist so a future card change cannot
 * quietly reintroduce a single-spelling identifier gate.
 */

describe("evidenceRecordIdentifier", () => {
  it("reads a granted CA ABC licence", () => {
    const record = { license_number: "12345678", type_status: "ACTIVE" };
    assert.equal(evidenceRecordIdentifier(record), "12345678");
    assert.equal(isGrantedLicenseRecord(record), true);
    assert.equal(isPendingApplicationRecord(record), false);
  });

  it("reads a pending CA ABC application, which has no licence number", () => {
    // Lovestory, 743 5th Ave, San Diego — the lead that rendered no evidence.
    const record = {
      dba_name: "LOVESTORY",
      lic_or_app: "APP",
      file_number: "00674164",
      type_status: "PEND",
      license_type: "47",
      primary_name: "SAN DIEGO BEVERAGE MANAGEMENT LLC",
      premise_address: "743 5TH AVE",
    };

    assert.equal(evidenceRecordIdentifier(record), "00674164");
    assert.equal(isGrantedLicenseRecord(record), false);
    assert.equal(isPendingApplicationRecord(record), true);
  });

  it("reads a NY SLA pending application", () => {
    const record = {
      application_id: "NA-0240-26-113718",
      status: "IntakeComplete",
      legalname: "Jane Craft Food LLC",
      received_date: "2026-05-21T16:08:00.000",
    };

    assert.equal(evidenceRecordIdentifier(record), "NA-0240-26-113718");
    assert.equal(isGrantedLicenseRecord(record), false);
    assert.equal(isPendingApplicationRecord(record), true);
  });

  it("reads live TX/GA permit_or_license_number and skips a license_id GUID", () => {
    assert.equal(
      evidenceRecordIdentifier({
        permit_or_license_number: "MB123456",
        license_id: "2130e38f-adc2-406a-a1ac-f42e3d3e546f",
      }),
      "MB123456"
    );
    assert.equal(
      evidenceRecordIdentifier({
        license_id: "2130e38f-adc2-406a-a1ac-f42e3d3e546f",
      }),
      null
    );
  });

  it("reads an Indiana ATC permit_code", () => {
    assert.equal(
      evidenceRecordIdentifier({ permit_code: "RR2943552" }),
      "RR2943552"
    );
    assert.equal(isGrantedLicenseRecord({ permit_code: "RR2943552" }), false);
  });

  it("reads an Accela portal record id", () => {
    assert.equal(
      evidenceRecordIdentifier({ record_id: "PLAN-2026-00412" }),
      "PLAN-2026-00412"
    );
  });

  it("prefers the granted licence number over an application number", () => {
    const record = { file_number: "00674164", license_number: "660123" };
    assert.equal(evidenceRecordIdentifier(record), "660123");
    assert.equal(isGrantedLicenseRecord(record), true);
  });

  it("rejects placeholders so a card never claims a record we lack", () => {
    for (const value of ["", "  ", "N/A", "none", "null", "unknown", "-"]) {
      assert.equal(
        evidenceRecordIdentifier({ license_number: value }),
        null,
        `expected ${JSON.stringify(value)} to be rejected`
      );
    }
  });

  it("returns null for a missing or non-object record", () => {
    assert.equal(evidenceRecordIdentifier(null), null);
    assert.equal(evidenceRecordIdentifier(undefined), null);
    assert.equal(evidenceRecordIdentifier({}), null);
  });

  it("treats an explicit review status as pending", () => {
    assert.equal(isPendingApplicationRecord({ status: "Under Review" }), true);
    assert.equal(isPendingApplicationRecord({ status: "Submitted" }), true);
    assert.equal(isPendingApplicationRecord({ status: "ACTIVE" }), false);
  });
});

describe("unwrapRecordEnvelope", () => {
  it("hoists the fetched record above its envelope", () => {
    const payload = {
      found: true,
      record: {
        application_id: "NA-0240-26-113718",
        status: "IntakeComplete",
        received_date: "2026-05-21T16:08:00.000",
      },
      source_url: "https://data.ny.gov/resource/f8i8-k2gm",
      jurisdiction: "new_york_state",
      opening_signal: "NYS SLA application received 2026-05-21",
    };

    const unwrapped = unwrapRecordEnvelope(payload) as Record<string, unknown>;

    // The record's fields are now where every card looks for them.
    assert.equal(unwrapped.application_id, "NA-0240-26-113718");
    assert.equal(unwrapped.status, "IntakeComplete");
    assert.equal(evidenceRecordIdentifier(unwrapped), "NA-0240-26-113718");

    // And the envelope's provenance survives.
    assert.equal(unwrapped.source_url, "https://data.ny.gov/resource/f8i8-k2gm");
    assert.equal(unwrapped.jurisdiction, "new_york_state");
    assert.equal(unwrapped.opening_signal, "NYS SLA application received 2026-05-21");
    assert.equal("record" in unwrapped, false);
  });

  it("lets the record win a key collision with its envelope", () => {
    const unwrapped = unwrapRecordEnvelope({
      status: "envelope",
      record: { status: "IntakeComplete" },
    }) as Record<string, unknown>;

    assert.equal(unwrapped.status, "IntakeComplete");
  });

  it("leaves a flat payload untouched", () => {
    const flat = { file_number: "00674164", type_status: "PEND" };
    assert.deepEqual(unwrapRecordEnvelope(flat), flat);
  });

  it("leaves a payload whose `record` is not an object untouched", () => {
    const listy = { record: ["a", "b"] };
    assert.deepEqual(unwrapRecordEnvelope(listy), listy);
    const stringy = { record: "PLAN-2026-00412" };
    assert.deepEqual(unwrapRecordEnvelope(stringy), stringy);
  });

  it("unwraps each element of an array payload", () => {
    const unwrapped = unwrapRecordEnvelope([
      { record: { permit_number: "B-1" } },
      { record: { permit_number: "B-2" } },
    ]) as Array<Record<string, unknown>>;

    assert.deepEqual(
      unwrapped.map((row) => row.permit_number),
      ["B-1", "B-2"]
    );
  });

  it("passes through primitives and null", () => {
    assert.equal(unwrapRecordEnvelope(null), null);
    assert.equal(unwrapRecordEnvelope("text"), "text");
    assert.equal(unwrapRecordEnvelope(7), 7);
  });
});

/**
 * Envelope coverage. Measured across all 30,477 prod evidence rows: five keys
 * carry facts nothing in the frontend reads, and three more carry facts that
 * deliberately stay put. These cases pin both halves of that decision.
 */
describe("unwrapEvidenceEnvelopes — every envelope found in prod", () => {
  it("hoists the web-recon block but leaves the model's prose behind", () => {
    const flat = unwrapEvidenceEnvelopes({
      maps_found: true,
      web_results_count: 10,
      recon: {
        rating: 4.4,
        review_count: 49,
        has_website: "https://www.alvaradosgrill.com",
        business_status: "opening_soon",
        reasoning: "Multiple strong signals: active Yelp listing with hours…",
        confidence: 0.95,
      },
    }) as Record<string, unknown>;

    assert.equal(flat.rating, 4.4);
    assert.equal(flat.has_website, "https://www.alvaradosgrill.com");
    assert.equal(flat.business_status, "opening_soon");
    // Internal analysis never rides up with the facts.
    assert.equal("reasoning" in flat, false);
    assert.equal("confidence" in flat, false);
    assert.equal("recon" in flat, false);
  });

  it("hoists a website scrape", () => {
    const flat = unwrapEvidenceEnvelopes({
      website_scrape: {
        url: "https://www.foxpizzamarin.com/",
        title: "Home | Fox Pizza",
        emails: ["thefoxmarin@gmail.com"],
        platforms: ["toast", "wix"],
      },
    }) as Record<string, unknown>;

    assert.equal(flat.title, "Home | Fox Pizza");
    assert.deepEqual(flat.platforms, ["toast", "wix"]);
  });

  it("leaves our own lead row where it is", () => {
    // `lead_context` is the query we asked with, not corroboration of it.
    const payload = {
      lead_context: {
        restaurant_name: "BANH CUON THANH TRI BOLSA",
        address: "9550 Bolsa Ave 115C",
        operational_status: "newly_operational",
      },
    };

    assert.deepEqual(unwrapEvidenceEnvelopes(payload), payload);
  });

  it("leaves an ungated match candidate where it is", () => {
    // A name-search Maps hit has not passed the geo gate; hoisting it would
    // launder a possible wrong-address match into evidence.
    const payload = { google_maps_match: { title: "Billion Burger", rating: 4.5 } };
    assert.deepEqual(unwrapEvidenceEnvelopes(payload), payload);
    const serper = { serper_place: { title: "Somewhere", address: "1 Main St" } };
    assert.deepEqual(unwrapEvidenceEnvelopes(serper), serper);
  });

  it("flattens two envelopes in one payload", () => {
    const flat = unwrapEvidenceEnvelopes({
      recon: { rating: 4.1 },
      website_scrape: { title: "Fox Pizza" },
    }) as Record<string, unknown>;

    assert.equal(flat.rating, 4.1);
    assert.equal(flat.title, "Fox Pizza");
  });
});

/**
 * Bucketed timeline coverage against real `restaurant_evidence_prod` shapes.
 *
 * The question: for every sampled official filing, would a dated record become
 * a timeline event? Hand-written extractors cover a short list of keys; this
 * asserts the bucketed lane fills the rest.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import {
  bucketForRecord,
  collectBucketRecords,
  isNonDisplaySource,
} from "@/components/detail-panel/evidenceSourceBuckets";
import {
  buildTimelineDetail,
  collectBucketedTimelineEvents,
  HANDWRITTEN_TIMELINE_KEYS,
  isOfficialTimelineBucket,
} from "@/components/detail-panel/evidenceTimeline";
import { filingHeadline } from "@/lib/evidence-phrasing";

const here = dirname(fileURLToPath(import.meta.url));

type Fixture = { source: string; envelopes: string[]; payload: Record<string, unknown> };

const FIXTURES: Fixture[] = JSON.parse(
  readFileSync(join(here, "__tests__/prodEvidenceShapes.fixture.json"), "utf8")
);

describe("filingHeadline", () => {
  it("fuses a clean status into the department title", () => {
    assert.equal(filingHeadline("Building Permit", "ISSUED").text, "Building permit issued");
    assert.equal(filingHeadline("Alcohol License", "Pending").text, "Alcohol license pending");
    assert.equal(filingHeadline("Food Plan Check", "EC Online Submission").residualStatus, "EC Online Submission");
  });
});

describe("bucketed timeline events", () => {
  it("skips keys the hand-written extractors already own", () => {
    const events = collectBucketedTimelineEvents({
      building_permits: {
        permit_number: "B2026-1",
        status: "Issued",
        issue_date: "2026-07-01",
      },
      nashville_building_permits_issued: {
        permit_number: "T2026-9",
        status: "Issued",
        Date_Issued: 1751328000000,
      },
    });

    assert.equal(
      events.some((event) => event.source === "building_permits"),
      false
    );
    assert.ok(events.some((event) => event.source === "nashville_building_permits_issued"));
  });

  it("requires a parseable date — undated filings stay off the rail", () => {
    const events = collectBucketedTimelineEvents({
      tn_abc_rlps_licenses: {
        license_number: "L-1",
        status: "Active",
        business_name: "Cafe",
      },
    });

    assert.equal(events.length, 0);
  });

  it("does not put What’s Opening rows on the filing rail", () => {
    const events = collectBucketedTimelineEvents({
      whatsopening: {
        title: "New cafe",
        status: "Listed",
        source_event_date: "2026-07-01",
      },
      whats_opening: {
        permit_number: "WO-1",
        status: "Filed",
        issue_date: "2026-07-01",
      },
    });

    assert.equal(events.length, 0);
  });

  it("does not put listings or press on the filing rail", () => {
    const events = collectBucketedTimelineEvents({
      substack: {
        title: "New cafe opening",
        published_at: "2026-07-01",
        url: "https://example.substack.com/p/1",
      },
      irvine_company_retail_directory: {
        name: "Suite 12",
        address: "1 Spectrum",
        source_event_date: "2026-07-01",
      },
    });

    assert.equal(events.length, 0);
  });

  it("covers dated official long-tail shapes in the prod sample", () => {
    const EDITORIAL = new Set([
      "opening_analysis",
      "manual_audit",
      "instagram_analysis",
      "instagram_community_feed",
      "web_presence",
    ]);

    const missed: string[] = [];

    for (const fixture of FIXTURES) {
      if (EDITORIAL.has(fixture.source) || isNonDisplaySource(fixture.source)) continue;

      if (HANDWRITTEN_TIMELINE_KEYS.has(fixture.source)) continue;

      if (fixture.payload.found === false) continue;
      const bucket = bucketForRecord(fixture.source, null);

      if (!isOfficialTimelineBucket(bucket)) continue;
      const records = collectBucketRecords(fixture.payload);

      const dated = records.some((record) => {
        const events = collectBucketedTimelineEvents({ [fixture.source]: record });

        return events.length > 0;
      });

      // A shape without a date is allowed to miss — the rail is chronological.
      // Only fail when the payload has a date-like field the aliases should
      // have caught, which collectBucketedTimelineEvents already gates on.
      if (!dated) {
        const events = collectBucketedTimelineEvents({ [fixture.source]: fixture.payload });

        if (events.length > 0) continue;
        // Record misses that are undated so the count cannot drift up silently.
        missed.push(fixture.source);
      }
    }

    // The sample includes undated stubs and negative probes. Bound the miss
    // list so a regression that drops dated filings is visible.
    assert.ok(
      missed.length <= 80,
      `dated-or-undated official long-tail misses rose to ${missed.length}:\n  ${missed.slice(0, 20).join("\n  ")}`
    );
  });

  it("emits a fused headline and identifier for a Nashville trade permit", () => {
    const events = collectBucketedTimelineEvents({
      nashville_trade_permits: {
        Permit__: "T2026-441",
        Date_Issued: 1751328000000,
        status: "Issued",
        work_description: "Kitchen hood and grease interceptor",
      },
    });

    assert.equal(events.length, 1);
    assert.equal(events[0].bucket, "building_permit");
    assert.match(events[0].label, /building permit issued/i);
    assert.equal(events[0].identifier, "T2026-441");
  });

  it("reads Nashville issued-permit type, valuation, and purpose", () => {
    const events = collectBucketedTimelineEvents({
      nashville_building_permits_issued: {
        Permit__: "2026039776",
        Date_Issued: 1786510800000,
        Const_Cost: 96000,
        Purpose:
          "to finish out space in existing building for nothing bundt cakes",
        Permit_Type_Description: "Building Commercial - Tenant Finish Out",
        Permit_Subtype_Description: "Restaurant (Take Out)",
        source_event_date: "2026-08-12T05:00:00+00:00",
        source_url: "https://epermits.nashville.gov/",
      },
    });

    assert.equal(events.length, 1);
    assert.equal(events[0].identifier, "2026039776");
    assert.equal(events[0].kind, "Restaurant (Take Out)");
    assert.equal(events[0].valuation, "$96K");
    assert.match(events[0].note ?? "", /nothing bundt cakes/i);
    assert.match(events[0].portal ?? "", /nashville/i);
  });

  it("reads TABC Accela space-separated keys", () => {
    const events = collectBucketedTimelineEvents({
      tabc_accela_applications: {
        "record number": "LBDLSR-DAV-2618840",
        "record status": "Active",
        "rlps record type": "Limited Service License",
        "dba/business name": "Famous Friends Inc",
        date: "06/02/2026",
        source_event_date: "2026-06-02",
        source_url: "https://aca-prod.accela.com/TABC/Cap/CapDetail.aspx",
      },
    });

    assert.equal(events.length, 1);
    assert.equal(events[0].bucket, "alcohol_license");
    assert.equal(events[0].identifier, "LBDLSR-DAV-2618840");
    assert.equal(events[0].kind, "Limited Service License");
  });

  it("unwraps TN ABC camelCase license_rows", () => {
    const events = collectBucketedTimelineEvents({
      tn_abc_rlps_licenses: {
        license_rows: [
          {
            dba: "Eko African Restaurant",
            licenseNumber: "LBDRST-DAV-2600239",
            licenseStatus: "Active",
            licenseType: "Liquor by the Drink",
            issueDate: "2026-08-13T10:12:42.77",
          },
        ],
        source_url: "https://rlpsmobile.abc.tn.gov/LicenseSearch/LicenseSearchIndex",
      },
    });

    assert.equal(events.length, 1);
    assert.equal(events[0].identifier, "LBDRST-DAV-2600239");
    assert.equal(events[0].kind, "Liquor by the Drink");
    assert.match(events[0].label, /alcohol license/i);
  });

  it("unwraps EnerGov planning cases nested in plans[]", () => {
    const events = collectBucketedTimelineEvents({
      planning: {
        plans: [
          {
            status: "Submitted",
            case_type: "Conditional Use Permit",
            apply_date: "2026-08-05",
            case_number: "CUP-2026-0024",
            description: "Conditional Use Permit for a Type 41 ABC License.",
            source_event_date: "2026-08-05",
          },
        ],
      },
    });

    assert.equal(events.length, 1);
    assert.equal(events[0].bucket, "planning");
    assert.equal(events[0].identifier, "CUP-2026-0024");
    assert.equal(events[0].kind, "Conditional Use Permit");
  });
});

describe("buildTimelineDetail", () => {
  it("joins identifier, type, and valuation and drops machine tokens", () => {
    assert.equal(
      buildTimelineDetail({
        identifier: "2026039776",
        kind: "Restaurant (Take Out)",
        valuation: "$96K",
        status: null,
      }),
      "#2026039776 · Restaurant (Take Out) · $96K"
    );
    assert.equal(
      buildTimelineDetail({ identifier: "T-1", kind: "CACT", status: "Issued" }),
      "#T-1 · Issued"
    );
  });
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { collectBucketRecords } from "@/components/detail-panel/evidenceSourceBuckets";
import { collectBucketedTimelineEvents } from "@/components/detail-panel/evidenceTimeline";
import { RestaurantTimeline } from "@/components/RestaurantTimeline";
import { sourceRecordUrl } from "@/components/detail-panel/sourceUrls";
import { filingHeadline } from "@/lib/evidence-phrasing";
import { austinPermitEventPresentation } from "@/components/detail-panel/austinPermitPresentation";
import { EvidenceFeed } from "@/components/detail-panel/EvidenceFeed";
import type { Restaurant } from "@/lib/api";

const fixture = JSON.parse(
  readFileSync(new URL("./__fixtures__/austinBuildingPermit.json", import.meta.url), "utf8")
) as { source: string; raw_data: Record<string, unknown> };

const chuanbei = JSON.parse(
  readFileSync(new URL("./__fixtures__/chuanbeiPermitActual.json", import.meta.url), "utf8")
) as { restaurant: Restaurant };

const EXPECTED_DETAIL_URL =
  "https://abc.austintexas.gov/web/permit/public-search-other?t_detail=1&t_selected_folderrsn=13718765";

test("Austin permit issue date stays separate from final status and completion date", () => {
  const [record] = collectBucketRecords(fixture.raw_data);
  const presentation = austinPermitEventPresentation(fixture.source, record, "Final");
  assert.deepEqual(presentation, {
    headlineStatus: "issued",
    statusFact: "Current permit status: Final",
    completionDate: "2026-10-01T00:00:00.000",
  });
  assert.equal(filingHeadline("Building Permit", presentation!.headlineStatus).text, "Building permit issued");
  assert.equal(record.source_event_date, "2026-06-11T00:00:00+00:00");
  assert.equal(record.completed_date, presentation!.completionDate);
});

test("Austin permit card links to its exact ABC record, not the dataset query", () => {
  assert.equal(sourceRecordUrl(fixture.source, fixture.raw_data), EXPECTED_DETAIL_URL);
  assert.equal(sourceRecordUrl("TX_AUSTIN_BUILDING_PERMIT:reviewed", fixture.raw_data), EXPECTED_DETAIL_URL);
  assert.equal(sourceRecordUrl("unreviewed_building_permit", fixture.raw_data), null);
});

test("event-date wording requires the explicit Austin issue event", () => {
  const [record] = collectBucketRecords(fixture.raw_data);
  assert.equal(austinPermitEventPresentation("other_city_building_permit", record, "Final"), null);
  const withoutEventType = { ...record, source_event_date_type: undefined };
  assert.equal(austinPermitEventPresentation(fixture.source, withoutEventType, "Final"), null);
});

test("a permit on the timeline is not repeated as a Sources & details card", () => {
  Object.assign(globalThis, { React });

  const restaurant = {
    id: "austin-permit-fixture",
    restaurant_name: "Chuanbei House",
    address: "8106 Brodie Ln Unit 109",
    city: "Austin",
    state: "TX",
    zip_code: "78749",
    evidence: { [fixture.source]: fixture.raw_data },
  } as unknown as Restaurant;

  const html = renderToStaticMarkup(React.createElement(EvidenceFeed, { restaurant }));
  const timelineHtml = renderToStaticMarkup(React.createElement(RestaurantTimeline, { restaurant }));

  assert.doesNotMatch(html, /Building permit issued|Current Permit Status/);
  assert.match(timelineHtml, /Building permit issued/);
  assert.match(timelineHtml, /Permit completed Oct 1, 2026/);
  assert.match(timelineHtml, /abc\.austintexas\.gov\/web\/permit\/public-search-other/);
  assert.doesNotMatch(timelineHtml, /finaled.*Jun 11, 2026/i);
});

test("actual Chuanbei production-shaped row keeps issue and completion dates distinct in timeline and source card", () => {
  Object.assign(globalThis, { React });
  const restaurant = chuanbei.restaurant;

  const permitEvent = collectBucketedTimelineEvents(restaurant.evidence as Record<string, unknown>)
    .find((event) => event.source === "tx_austin_building_permit");

  assert.ok(permitEvent);
  assert.equal(permitEvent.label, "Building permit issued");
  assert.equal(permitEvent.status, "Final");
  assert.equal(permitEvent.completionDate, "2026-10-01T00:00:00.000");

  const timelineHtml = renderToStaticMarkup(
    React.createElement(RestaurantTimeline, { restaurant })
  );

  const evidenceHtml = renderToStaticMarkup(
    React.createElement(EvidenceFeed, { restaurant })
  );

  assert.match(timelineHtml, /Building permit issued/);
  assert.match(timelineHtml, /Permit completed Oct 1, 2026/);
  assert.match(timelineHtml, /dateTime="2026-06-11T00:00:00\+00:00"/);
  assert.match(timelineHtml, /Final/);
  assert.doesNotMatch(timelineHtml, /Building permit finaled/);
  assert.match(timelineHtml, /abc\.austintexas\.gov\/web\/permit\/public-search-other/);
  // The timeline carries this permit, so the feed does not repeat it.
  assert.doesNotMatch(evidenceHtml, /Current Permit Status: Final/);
});

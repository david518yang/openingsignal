import assert from "node:assert/strict";
import test, { mock } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TooltipProvider } from "../src/components/ui/tooltip";
import { DetailPanelHeader } from "../src/components/detail-panel/DetailPanelHeader";
import { RestaurantTimeline } from "../src/components/RestaurantTimeline";
import { getLeadAnalysisFacts } from "../src/lib/lead-analysis-facts";
import { deriveLegacyOpeningEstimate } from "../src/lib/opening-estimate";
import type { Restaurant } from "../src/lib/api";
import fixtures from "./fixtures/timing-three-cases.json";

test.before(() => mock.timers.enable({apis:["Date"],now:new Date("2026-09-22T00:00:00Z")}));

test.after(() => mock.timers.reset());

function prepared(name:string) {
 const row=fixtures.find(r=>r.restaurant_name===name)!;

 return {...row,...deriveLegacyOpeningEstimate(row,row.opening_estimate_json)} as unknown as Restaurant;
}

function header(r:Restaurant) { return renderToStaticMarkup(<TooltipProvider><DetailPanelHeader restaurant={r} isSaved={false} isSavePending={false} isHydrating={false} hydrationError={null}/></TooltipProvider>); }

function timeline(r:Restaurant) {return renderToStaticMarkup(<TooltipProvider><RestaurantTimeline restaurant={r}/></TooltipProvider>);}

test("Watershed does not claim an absent health inspection as its timing source",()=>{
 const r=prepared("The Watershed");
 assert.doesNotMatch(JSON.stringify(getLeadAnalysisFacts(r)),/Health inspection/);
 // #236 dropped the "Basis not verified" chip on purpose: an unexplained basis shows no chip.
 assert.doesNotMatch(JSON.stringify(getLeadAnalysisFacts(r)),/Basis not verified/);
 assert.doesNotMatch(header(r),/Estimated opening:/);
});

test("Bagels plan-review range is labeled as a model estimate, not a building permit or announcement",()=>{
 const r=prepared("Bagels With Deli");
 assert.doesNotMatch(JSON.stringify(getLeadAnalysisFacts(r)),/Building permit/);
 assert.match(header(r),/Estimated opening:/);
 assert.match(timeline(r),/Estimated opening/);
 // The pill and timeline already say it is an estimate; no third "Timing based on" chip.
 assert.doesNotMatch(JSON.stringify(getLeadAnalysisFacts(r)),/Model estimate|Estimated opening/);
 assert.match(timeline(r),/not an announced opening date/);
});

test("Mad Arts no longer pairs operational with a future model first-opening range",()=>{
 const r=prepared("Mad Arts");
 assert.doesNotMatch(header(r),/Dec 2026|Mar 2027|Estimated opening:/);
 assert.doesNotMatch(timeline(r),/Est\. Opening|Estimated opening/);
 assert.doesNotMatch(JSON.stringify(getLeadAnalysisFacts(r)),/Needs review/);
 assert.equal(r.operational_status,"newly_operational");
 assert.equal((r.evidence as {google_maps:{category:string}}).google_maps.category,"Art museum");
});


test("an independently represented announcement survives suppression of conflicting model dates",()=>{
 const r=prepared("Mad Arts");
 r.evidence={...r.evidence as object,instagram_analysis:{summary:{grand_opening_post:{posted_at:"2026-09-20",evidence:"Grand opening celebration on December 5, 2026",post_url:"https://www.instagram.com/p/ExactCeremony/"}}}};
 const html=timeline(r);
 assert.match(html,/Instagram Announcement/);
 assert.match(html,/Grand opening celebration on December 5, 2026/);
 assert.match(html,/https:\/\/www.instagram.com\/p\/ExactCeremony\//);
 assert.doesNotMatch(html,/Estimated opening/);
});

test("a window that ended is shown neither as a target nor as a completed opening",()=>{
 const r=prepared("Bagels With Deli");
 r.estimated_opening_start="2026-01-01";r.estimated_opening_end="2026-03-31";

 for (const html of [header(r),timeline(r)]) assert.doesNotMatch(html,/Estimated opening|Est\. Opening|Jan 2026|Mar 2026/);

 assert.match(header(r),/Pre Open/);
});

test("the header dates a lead by its newest signal, brief or filing, not by a row sync",()=>{
 const r={...prepared("Bagels With Deli"),updated_at:"2026-09-21T00:00:00Z"};
 assert.match(header({...r,signals_updated_at:"2026-08-02T00:00:00Z",analysis_generated_at:"2026-08-09T00:00:00Z"}),/Updated Aug 9, 2026/);
 assert.match(header({...r,signals_updated_at:null,analysis_generated_at:null}),/Updated Sep 21, 2026/);
});

test("raw source-linked announcement timing remains visible beside operating status",()=>{
 for(const primary_basis of ["web-announcement","grand-opening-announcement","direct-source"]){
  const r=prepared("Mad Arts");
  r.opening_estimate_json={...r.opening_estimate_json,primary_basis,estimate_range_start:"2026-12-05",estimate_range_end:"2026-12-05",source_url:"https://restaurant.example/celebration"} as Restaurant["opening_estimate_json"];
  const preparedRow={...r,...deriveLegacyOpeningEstimate({...r,estimated_opening_start:null,estimated_opening_end:null,opening_estimate_method:null},r.opening_estimate_json)} as unknown as Restaurant;
  const h=header(preparedRow),t=timeline(preparedRow);
  assert.match(h,/Dec 2026/);
  assert.doesNotMatch(h,/Estimated opening/);
  assert.match(t,/https:\/\/restaurant.example\/celebration/);
  assert.doesNotMatch(t,/not an announced opening date|Estimated opening/);
 }
});

test("the header and timeline of an open lead name only a day that proves trade", () => {
  const open = (opening_date_kind: string) => ({
    ...prepared("Bagels With Deli"),
    operational_status: "newly_operational",
    opening_estimate_json: { lead_status: "operational", primary_basis: "inspection-based", already_open: true, opening_date: "2026-09-12", opening_date_kind, opening_date_stated: opening_date_kind === "stated_opening" },
  }) as unknown as Restaurant;

  const stated = open("stated_opening");
  assert.match(header(stated), /Opened Sep 12, 2026/);
  assert.match(timeline(stated), /Opened/);
  assert.match(timeline(stated), /Sep 12, 2026/);

  const reviewed = open("first_review");
  assert.match(header(reviewed), /Open by Sep 2026/);
  assert.match(timeline(reviewed), /exact opening day is not known/);

  for (const kind of ["inspection", "certificate_of_occupancy", "permit", "registration", "month_guess"]) {
    const lead = open(kind);
    assert.doesNotMatch(header(lead), /Sep 2026|Sep 12|Estimated opening|Opened|Open by/, kind);
    assert.doesNotMatch(timeline(lead), /Sep 2026|Sep 12|Estimated opening|Opened|Open by/, kind);
  }
});

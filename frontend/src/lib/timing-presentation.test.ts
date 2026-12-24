import assert from "node:assert/strict";
import test from "node:test";
import { formatPinOpeningDate, timingPresentation } from "./timing-presentation";
import type { OpeningEstimateJson, Restaurant } from "./api";

const now = new Date("2026-09-22T00:00:00Z");
const base = {id:"fixture",restaurant_name:"Cafe",opening_estimate_json:{primary_basis:"permit-based",estimate_range_start:"2026-12",estimate_range_end:"2027-03"}} as Restaurant;

test("model window conflicts are suppressed for JSON and precomputed API shapes", () => {
  for (const fields of [{}, {estimated_opening_start:"2026-12-01",estimated_opening_end:"2027-03-31",opening_estimate_method:"permit_based"}]) {
    const result=timingPresentation({...base,...fields,operational_status:"newly_operational"},now);
    assert.equal(result.conflictingFuture,true);
    assert.equal(result.start,null);
    assert.equal(result.end,null);
  }

  assert.equal(timingPresentation({...base,operational_status:"pre_open"},now).start,"2026-12-01");
});

test("source tokens never invent a building permit or borrow unrelated evidence", () => {
  assert.equal(timingPresentation(base,now).basis,"Permit / plan-review estimate");
  const r={...base,opening_estimate_json:{primary_basis:"routine-inspection"},evidence:{media_feed:{source_url:"https://example.com"}}} as Restaurant;
  assert.equal(timingPresentation(r,now).basis,null);
  assert.equal(timingPresentation({...r,evidence:{health_inspection:{status:"completed"}}} as Restaurant,now).basis,"Inspection-based estimate");
  assert.equal(timingPresentation({...r,evidence:{health_inspection:{found:false}}} as Restaurant,now).basis,null);
});

test("presentation never mutates stored timing or lifecycle",()=>{
 const r={...base,operational_status:"newly_operational"};
 const before=JSON.stringify(r);
 timingPresentation(r,now);
 assert.equal(JSON.stringify(r),before);
});

test("a model range crossing today is suppressed for an operating venue",()=>{
 const r={...base,operational_status:"newly_operational",opening_estimate_json:{primary_basis:"permit-based",estimate_range_start:"2026-08",estimate_range_end:"2026-12"}} as Restaurant;
 assert.equal(timingPresentation(r,now).conflictingFuture,true);
});

test("linked raw announcement and direct-source timing never become model dates",()=>{
 for (const primary_basis of ["web-announcement","grand-opening-announcement","direct-source"]) {
  const r={...base,operational_status:"newly_operational",opening_estimate_json:{primary_basis,estimate_range_start:"2026-12-05",estimate_range_end:"2026-12-05",source_url:"https://restaurant.example/opening"}} as unknown as Restaurant;
  const result=timingPresentation(r,now);
  assert.equal(result.conflictingFuture,false);
  assert.equal(result.start,"2026-12-05");
  assert.doesNotMatch(result.label,/Model/);
  assert.doesNotMatch(result.detail,/not an announced/);
  assert.equal(result.sourceUrl,"https://restaurant.example/opening");
 }
});

test("ambiguous review methods and unlinked announcements remain uncertain",()=>{
 for(const primary_basis of ["web-announcement","grand-opening-announcement","direct-source","review-based","press-coverage","web-research",""]){
  const r={...base,operational_status:"newly_operational",opening_estimate_method:"review_based",estimated_opening_start:"2026-12-05",opening_estimate_json:{primary_basis}} as Restaurant;
  const result=timingPresentation(r,now);
  assert.equal(result.conflictingFuture,false);
  assert.equal(result.label,"Opening timing");
  assert.doesNotMatch(result.detail,/not an announced/);
  assert.equal(result.start,null);
  assert.equal(result.end,null);
 }
});

test("FM-FE-242: unverified timing has no window; verified timing keeps its window",()=>{
 // Dutch Bros Santa Ana shape: a range with no verified basis.
 const unverified={...base,operational_status:"pre_open",opening_estimate_json:{primary_basis:"web-research",estimate_range_start:"2027-09",estimate_range_end:"2027-11"}} as Restaurant;
 const hidden=timingPresentation(unverified,now);
 assert.equal(hidden.start,null);
 assert.equal(hidden.end,null);
 const linked={...unverified,opening_estimate_json:{primary_basis:"web-announcement",estimate_range_start:"2027-09",estimate_range_end:"2027-11",source_url:"https://example.com/opening"}} as unknown as Restaurant;

 for (const r of [linked,{...base,operational_status:"pre_open"} as Restaurant]) {
  const shown=timingPresentation(r,now);
  assert.ok(shown.start&&shown.end);
  assert.doesNotMatch(shown.label,/unverified/);
 }
});

test("the map popup never shows a business registration day as the opening window", () => {
  for (const location_start_date of ["2025-08-07", "2027-06-15"]) {
    for (const operational_status of ["pre_open", "newly_operational"]) {
      const lead = { id: "registry-only", operational_status, location_start_date } as Restaurant;
      assert.equal(formatPinOpeningDate(lead), "");
    }
  }

  const estimated = { ...base, operational_status: "pre_open", location_start_date: "2025-08-07" } as Restaurant;
  const window = { estimated_opening_start: "2099-02-15", estimated_opening_end: "2099-04-15" };
  assert.equal(formatPinOpeningDate({ ...estimated, ...window }), "Feb 2099");
});

const METHODS = ["unknown", "review-based", "press-based", "permit-based", "mixed-signals"];

const stated = (fields: Partial<OpeningEstimateJson> = {}, operational_status = "pre_open") => ({
  ...base,
  operational_status,
  opening_estimate_json: {
    primary_basis: "unknown",
    estimate_range_start: "2027-01",
    estimate_range_end: "2027-04",
    opening_window_stated: "source",
    opening_window_source_url: "https://example.com/story",
    ...fields,
  },
}) as Restaurant;

test("a window that its quote states is shown as the linked source's, whatever method name is stored", () => {
  for (const primary_basis of METHODS) {
    const result = timingPresentation(stated({ primary_basis }), now);
    assert.equal(result.start, "2027-01-01");
    assert.equal(result.end, "2027-04-30");
    assert.equal(result.label, "Source-reported timing");
    assert.equal(result.basis, "Source-reported timing");
    assert.equal(result.detail, "Timing reported in the linked source");
    assert.equal(result.sourceUrl, "https://example.com/story");
  }
});

test("a form's or an estimator site's window is shown as an estimate, never as a report", () => {
  for (const primary_basis of METHODS) {
    const result = timingPresentation(stated({ primary_basis, opening_window_stated: "estimate" }), now);
    assert.equal(result.start, "2027-01-01");
    assert.equal(result.end, "2027-04-30");
    assert.equal(result.label, "Estimated opening");
    assert.equal(result.detail, "Estimated from available records; not an announced opening date");
    assert.equal(result.sourceUrl, null);
    assert.ok(!/report/i.test(result.basis ?? ""), `${primary_basis}: ${result.basis}`);
  }
});

test("a stated window that ended, or that an open card holds, is not shown", () => {
  const ended = { estimate_range_start: "2026-06", estimate_range_end: "2026-08" };

  for (const primary_basis of ["unknown", "permit-based"]) {
    assert.equal(timingPresentation(stated({ ...ended, primary_basis }), now).start, null);
    assert.equal(timingPresentation(stated({ primary_basis }, "newly_operational"), now).start, null);
  }

  const guess: Partial<OpeningEstimateJson> = { opening_window_stated: "estimate" };
  assert.equal(timingPresentation(stated({ ...ended, ...guess }), now).start, null);
  assert.equal(timingPresentation(stated(guess, "newly_operational"), now).start, null);
});

test("a window that its quote does not state, or that has no link, keeps today's rule", () => {
  for (const unstated of [{ opening_window_stated: undefined }, { opening_window_source_url: null }]) {
    assert.equal(timingPresentation(stated(unstated), now).start, null);
    assert.equal(timingPresentation(stated({ ...unstated, primary_basis: "permit-based" }), now).label, "Estimated opening");
  }
});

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

const openLead = (kind: string | null, opening_date = "2026-09-12") => ({
  ...base,
  operational_status: "newly_operational",
  opening_estimate_json: {
    already_open: true,
    primary_basis: "inspection-based",
    opening_date,
    opening_date_kind: kind,
    opening_date_stated: kind === "stated_opening",
    opening_date_source_url: "https://example.com/opening",
  },
}) as unknown as Restaurant;

test("an open lead names a day only for a stated opening or a first review", () => {
  assert.deepEqual(timingPresentation(openLead("stated_opening"), now).openDay, {
    day: "2026-09-12",
    label: "Opened",
    date: "Sep 12, 2026",
    detail: "Opening day stated by a source",
    sourceUrl: "https://example.com/opening",
  });

  const review = timingPresentation(openLead("first_review"), now).openDay;
  assert.equal(review?.label, "Open by");
  assert.equal(review?.date, "Sep 2026");
});

for (const kind of [
  "inspection", "certificate_of_occupancy", "permit", "registration", "month_guess", "publish_date", "unknown", null,
]) {
  test(`an open lead whose day is ${kind ?? "without a kind"} shows no day and no window`, () => {
    const timing = timingPresentation(openLead(kind), now);
    assert.equal(timing.openDay, null);
    assert.equal(timing.start, null);
    assert.equal(timing.end, null);
    assert.equal(timing.basis, null);
  });
}

test("a stated day without the server's yes is not shown", () => {
  const lead = openLead("stated_opening");
  Object.assign(lead.opening_estimate_json ?? {}, { opening_date_stated: undefined });
  assert.equal(timingPresentation(lead, now).openDay, null);
});

test("a future, partial or impossible day of an open lead is not shown", () => {
  for (const day of ["2026-10-01", "2026-09", "2026", "2026-02-31x", "2026-13-01"]) {
    assert.equal(timingPresentation(openLead("stated_opening", day), now).openDay, null, day);
  }
});

test("the map popup never shows a day for an open lead", () => {
  for (const kind of ["stated_opening", "first_review", "inspection", null]) {
    assert.equal(formatPinOpeningDate(openLead(kind)), "");
  }
});

test("a pre-open lead keeps its window, even with a stale open flag or a stored day kind", () => {
  const window = timingPresentation({ ...base, operational_status: "pre_open" }, now);
  assert.equal(window.start, "2026-12-01");
  assert.equal(window.label, "Estimated opening");
  assert.equal(window.basis, "Permit / plan-review estimate");
  assert.equal(window.openDay, null);

  const stored = {
    ...base,
    operational_status: "pre_open",
    opening_estimate_json: { ...base.opening_estimate_json, opening_date_kind: "stated_opening" },
  } as unknown as Restaurant;

  assert.deepEqual(timingPresentation(stored, now), window);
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

const ENDED = { estimate_range_start: "2026-03", estimate_range_end: "2026-08" };

const LINKED = { source_url: "https://example.com/opening" };

for (const [name, fields] of Object.entries({
  "model": { primary_basis: "permit-based" },
  "announced": { primary_basis: "web-announcement", ...LINKED },
  "announced grand opening": { primary_basis: "grand-opening-announcement", ...LINKED },
  "source-reported": { primary_basis: "direct-source", ...LINKED },
})) {
  test(`a ${name} window that ended is not shown on a lead that is not open`, () => {
    for (const operational_status of ["pre_open", "opening_soon", "unknown"]) {
      for (const already_open of [false, true]) {
        // SAFETY: a fixture holds only the fields that the rule reads.
        const lead = { ...base, operational_status, opening_estimate_json: { ...fields, ...ENDED, already_open } } as unknown as Restaurant;
        const timing = timingPresentation(lead, now);
        assert.deepEqual([timing.start, timing.end, timing.basis], [null, null, null], `${operational_status} ${already_open}`);
        assert.equal(formatPinOpeningDate(lead, now), "");
      }
    }
  });

  test(`a ${name} window is shown through its last day`, () => {
    // SAFETY: a fixture holds only the fields that the rule reads.
    const lead = { ...base, operational_status: "pre_open", opening_estimate_json: { ...fields, ...ENDED } } as unknown as Restaurant;
    assert.equal(timingPresentation(lead, new Date("2026-08-31T12:00:00Z")).end, "2026-08-31");
    assert.equal(timingPresentation(lead, new Date("2026-09-01T12:00:00Z")).end, null);
  });
}

test("the map popup names the end of a window in progress, never only a month that is over", () => {
  // SAFETY: a fixture holds only the fields that the rule reads.
  const lead = { ...base, operational_status: "pre_open", opening_estimate_json: { primary_basis: "permit-based", estimate_range_start: "2026-07", estimate_range_end: "2026-11" } } as Restaurant;
  assert.equal(formatPinOpeningDate(lead, now), "Jul 2026 - Nov 2026");
  assert.equal(formatPinOpeningDate(lead, new Date("2026-07-20T00:00:00Z")), "Jul 2026");
});

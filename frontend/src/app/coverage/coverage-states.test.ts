import assert from "node:assert/strict";
import test from "node:test";
import { coverageAreas } from "@/components/landing/coverage-data";
import { resolvedStateGroups } from "./coverage-groups";
import {
  areaCities,
  areasAreDisjoint,
  coverageStatePaths,
  coverageStates,
  getCoverageState,
  stateAreaRows,
  stateFaqs,
  stateLeadTotals,
  stateSlug,
  withLiveCounts,
} from "./coverage-states";

test("state slugs are full lowercase names", () => {
  assert.equal(stateSlug("Texas"), "texas");
  assert.equal(stateSlug("New York"), "new-york");
  assert.equal(stateSlug("District of Columbia"), "district-of-columbia");
});

test("every state tab with areas has one page with a unique, valid slug", () => {
  const states = coverageStates();
  const slugs = states.map((state) => state.slug);

  assert.equal(states.length, resolvedStateGroups().length);
  assert.ok(states.length > 0);
  assert.equal(new Set(slugs).size, slugs.length);

  for (const state of states) {
    assert.match(state.slug, /^[a-z]+(-[a-z]+)*$/);
    assert.ok(state.areas.length > 0, `${state.label} has no areas`);
    assert.equal(getCoverageState(state.slug)?.id, state.id);
  }
});

test("unknown and two-letter slugs do not resolve", () => {
  assert.equal(getCoverageState("tx"), undefined);
  assert.equal(getCoverageState("nowhere"), undefined);
});

test("sitemap paths cover every state page", () => {
  const paths = coverageStatePaths();

  assert.equal(paths.length, coverageStates().length);
  assert.ok(paths.includes("/coverage/texas"));
  assert.ok(paths.includes("/coverage/california"));
});

test("live totals count a lead in a shared ZIP once", () => {
  const [first, second] = coverageAreas;
  const shared = first.zipPoints[0];
  const areas = [first, { ...second, zipPoints: [...second.zipPoints, shared] }];

  assert.equal(areasAreDisjoint(areas), false);

  const totals = stateLeadTotals(
    areas,
    [
      { zip_code: shared.zip, first_display_eligible_at: "2026-11-29T00:00:00Z" },
      { zip_code: second.zipPoints[0].zip, first_display_eligible_at: "2026-01-01T00:00:00Z" },
      { zip_code: "00000", first_display_eligible_at: null },
    ],
    new Date("2026-11-30T00:00:00Z"),
  );

  assert.deepEqual(totals, { visible: 2, new30: 1, asOf: "2026-11-30" });
});

test("static totals sum disjoint areas and keep the newest as-of date", () => {
  const [first, second] = coverageAreas;

  const areas = withLiveCounts([first, second], {
    [first.id]: { visible: 10, new30: 2, asOf: "2026-11-01" },
    [second.id]: { visible: 5, new30: 1, asOf: "2026-11-30" },
  });

  assert.ok(areasAreDisjoint(areas));
  assert.deepEqual(stateLeadTotals(areas), { visible: 15, new30: 3, asOf: "2026-11-30" });
});

test("static totals are withheld when areas share a ZIP", () => {
  const [first, second] = coverageAreas;
  const overlapping = [first, { ...second, zipPoints: [...second.zipPoints, first.zipPoints[0]] }];

  assert.equal(stateLeadTotals(overlapping).asOf, null);
});

test("totals without counts yield no count line or count FAQ", () => {
  const state = coverageStates()[0];
  const areas = state.areas.map((area) => ({ ...area, leads: undefined }));
  const totals = stateLeadTotals(areas);

  assert.equal(totals.asOf, null);
  assert.ok(stateFaqs(state, totals).every((faq) => !faq.question.startsWith("How many")));
});

test("area rows list named cities, never the ZIP catch-all", () => {
  for (const state of coverageStates()) {
    const rows = stateAreaRows(state);

    assert.equal(rows.length, state.areas.length + 1);

    for (const area of state.areas) assert.ok(!areaCities(area).includes("Surrounding ZIPs"));
  }
});

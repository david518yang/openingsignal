import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
  comingSoonMetros,
  coverageAreas,
  expansionAreaStates,
  type CoverageArea,
} from "@/components/landing/coverage-data";
import {
  areaForName,
  areasForState,
  comingSoonByState,
  leadCountLine,
  metroLine,
  resolvedStateGroups,
  stateGroups,
  stateMetroLines,
  territoryLabelPoints,
  withExpansionAreas,
} from "./coverage-groups";
// Generator and status-check helpers (plain ESM scripts, guarded main()).
import {
  areaId,
  areas as generatorAreas,
  countTargets,
  mergeCoverageAreas,
  planCoverageAreas,
  zipBelongsToState,
} from "../../../scripts/generate-coverage-data.mjs";
import { expansionAreas } from "../../../scripts/coverage-expansion-metros.mjs";
import expansionZips from "../../../scripts/coverage-expansion-zips.json";
import zonesSnapshot from "../../../scripts/coverage-zones.json";
import { checkAreaStatuses, earnedStatus, unlistedZones } from "../../../scripts/coverage-area-counts.mjs";

const stateFipsByGroupId: Record<string, string> = {
  CA: "06", CO: "08", FL: "12", GA: "13", IL: "17", IN: "18", KY: "21", LA: "22", MA: "25",
  NY: "36", ND: "38", OH: "39", SD: "46", TN: "47", TX: "48", WA: "53",
  // Expansion metros.
  AZ: "04", DC: "11", KS: "20", MD: "24", MI: "26", MO: "29", NV: "32",
  NM: "35", NC: "37", PA: "42", UT: "49", VA: "51", OR: "41", SC: "45", WI: "55", MN: "27", NJ: "34",
  RI: "44", CT: "09", NH: "33", VT: "50", ME: "23", OK: "40", IA: "19",
  NE: "31", DE: "10", AL: "01", WV: "54", ID: "16", MT: "30", WY: "56",
};

const COUNTS_FIXTURE = "test/fixtures/coverage-area-counts-20261207.json";

function countsRows() {
  return JSON.parse(fs.readFileSync(path.join(process.cwd(), COUNTS_FIXTURE), "utf8")).rows;
}

function area(name: string): CoverageArea {
  const found = areaForName(name);
  assert.ok(found, `missing coverage area ${name}`);

  return found;
}

function territoryNames(name: string) {
  return area(name).territories.map((territory) => territory.name);
}

describe("coverage page state groups", () => {
  it("resolves every listed area name to exactly one generated area", () => {
    for (const group of stateGroups) {
      for (const name of group.areaNames) {
        const matches = coverageAreas.filter((candidate) => candidate.name === name);
        assert.equal(matches.length, 1, `${group.id}: ${name} matched ${matches.length} areas`);
      }

      assert.equal(areasForState(group).length, group.areaNames.length);
    }
  });

  it("lists every generated area under some state tab (no orphans)", () => {
    const listed = new Set(resolvedStateGroups().flatMap((group) => group.areaNames));
    const orphans = coverageAreas.map((candidate) => candidate.name).filter((name) => !listed.has(name));
    assert.deepEqual(orphans, []);
  });

  it("fails closed instead of showing Los Angeles for an unknown name", () => {
    assert.equal(areaForName("Nowhere County"), undefined);
    const group = { id: "XX", label: "Test", areaNames: ["Nowhere County", "Houston"] };
    assert.deepEqual(areasForState(group).map((candidate) => candidate.name), ["Houston"]);
    const empty = { id: "YY", label: "Empty", areaNames: ["Nowhere County"] };
    assert.deepEqual(
      resolvedStateGroups([empty, group]).map((candidate) => candidate.id).filter((id) => ["XX", "YY"].includes(id)),
      ["XX"],
    );
    assert.ok(!areasForState(group).some((candidate) => candidate.id === "ca-los-angeles-county"));
  });

  it("has a metro line and an outline icon for every state tab", () => {
    for (const group of stateGroups) {
      assert.ok(stateMetroLines[group.id], `${group.id} metro line`);
    }

    // Expansion states get a tab as soon as a metro is promoted.
    const states = new Set([
      ...stateGroups.map((group) => group.id),
      ...expansionAreas.map((metro: { state: string }) => metro.state),
    ]);

    for (const state of Array.from(states)) {
      const icon = path.join(process.cwd(), "public/icons/states", `outline-${state.toLowerCase()}.svg`);
      assert.ok(fs.existsSync(icon), `${state} icon at ${icon}`);
    }

    assert.match(stateMetroLines.TX, /Fort Worth/);
    assert.match(stateMetroLines.CO, /Colorado Springs/);
    assert.doesNotMatch(stateMetroLines.FL, /and more/);
  });

  it("keeps every area's ZIPs inside its own state", () => {
    for (const group of resolvedStateGroups()) {
      for (const candidate of areasForState(group)) {
        const foreign = candidate.zipPoints
          .map((point) => point.zip)
          .filter((zip) => !zipBelongsToState(zip, stateFipsByGroupId[group.id]));

        assert.deepEqual(foreign, [], `${candidate.name} has out-of-state ZIPs`);
      }
    }
  });
});

describe("coverage areas from the 2026-10-06 review", () => {
  it("drops the New Jersey ZIPs from New York City", () => {
    const nyc = area("New York City").zipPoints.map((point) => point.zip);
    assert.deepEqual(nyc.filter((zip) => zip.startsWith("07") || zip.startsWith("08")), []);
    assert.ok(nyc.includes("10001") && nyc.includes("11201"));
  });

  it("names Fort Worth and the north DFW suburbs", () => {
    assert.ok(areaForName("Dallas-Fort Worth"));
    assert.equal(areaForName("Dallas-Ft Worth"), undefined);

    for (const city of ["Fort Worth", "Frisco", "McKinney", "Denton", "Celina"])
      assert.ok(territoryNames("Dallas-Fort Worth").includes(city), city);
  });

  it("adds the LA, OC, San Diego and Inland Empire territories paying users hold", () => {
    for (const city of ["Torrance", "Gardena", "Alhambra", "West Covina", "Santa Clarita", "Downey", "Compton"])
      assert.ok(territoryNames("Los Angeles County").includes(city), city);

    for (const city of ["Mission Viejo", "Laguna Niguel", "Dana Point"])
      assert.ok(territoryNames("Orange County").includes(city), city);

    for (const city of ["El Cajon", "Santee", "Spring Valley", "Escondido", "San Marcos", "Vista"])
      assert.ok(territoryNames("San Diego County").includes(city), city);

    for (const city of ["Temecula", "Murrieta", "Menifee"])
      assert.ok(territoryNames("Inland Empire").includes(city), city);
    assert.deepEqual(territoryNames("Antelope Valley").sort(), ["Lancaster", "Palmdale"]);
    // Uber Eats South Bay and Global Payments Santa Clarita ZIPs are now on the page.
    const la = new Set(area("Los Angeles County").zipPoints.map((point) => point.zip));

    for (const zip of ["90501", "90247", "91355", "91801"]) assert.ok(la.has(zip), zip);
    assert.ok(area("Antelope Valley").zipPoints.some((point) => point.zip === "93534"));
  });

  it("adds Colorado Springs, Front Range North and Louisiana", () => {
    assert.ok(territoryNames("Colorado Springs").includes("Colorado Springs"));
    assert.ok(territoryNames("Front Range North").includes("Boulder"));
    assert.equal(area("New Orleans").id, "la-new-orleans");
    assert.ok(area("New Orleans").zipPoints.some((point) => point.zip === "70130"));
  });

  it("folds thin Florida, Indiana and New York tiles", () => {
    for (const gone of ["Manatee County", "Martin County", "Collier County", "Duval County", "Pasco County",
      "South Bend", "Evansville", "Lafayette", "Buffalo", "Rochester", "Sonoma County",
      "Santa Barbara County", "Kern County", "Alameda County", "Hillsborough County"])
      assert.equal(areaForName(gone), undefined, gone);
    assert.equal(area("Southwest & First Coast").status, "Live"); // earned by 2026-11-09
    assert.equal(area("Other Indiana Cities").status, "Early");
    assert.equal(area("Upstate New York").status, "Expanding"); // 11 added in 30 days by 2026-11-30
  });

  it("only claims a status the production counts support", () => {
    const results = checkAreaStatuses(coverageAreas, countsRows());
    assert.deepEqual(results.filter((result: { ok: boolean }) => !result.ok), []);
    // The over-claims the review found are gone.
    assert.equal(area("North Bay").status, "Expanding"); // 16 new in 30 days by 2026-11-09
    assert.equal(area("Kern & South Valley").status, "Expanding"); // 14 added in 30 days by 2026-11-30
    assert.equal(area("Sacramento Valley").status, "Early");

    // Earned by 2026-10-23.
    for (const name of ["Central Coast", "Louisville", "Cincinnati"])
      assert.equal(area(name).status, "Expanding", name);
  });

  it("labels every area from the 2026-12-07 production counts", () => {
    // The committed labels are exactly what a counted run produces.
    const plan = planCoverageAreas({ committedAreas: coverageAreas, rows: countsRows() });
    assert.deepEqual(plan.thinCore, []);

    const planned = Object.fromEntries(
      plan.listed.map((config: { name: string; status: string }) => [config.name, config.status]),
    );

    for (const listed of coverageAreas) assert.equal(listed.status, planned[listed.name], listed.name);

    // Earned upgrades since the 2026-10-12 review; Boston crossed 100 visible on 2026-10-27,
    // Philadelphia on 2026-12-07.
    for (const name of ["Denver Metro", "Phoenix", "Las Vegas", "Boston", "Philadelphia"])
      assert.equal(area(name).status, "Live", name);

    // Under 30 newly visible in 30 days by 2026-12-07, so no longer Live.
    for (const name of ["Nashville", "Atlanta", "Indianapolis Metro", "New Orleans", "King County"])
      assert.equal(area(name).status, "Expanding", name);

    for (const name of ["Fort Wayne"]) assert.equal(area(name).status, "Early", name);

    // Held back on purpose despite their counts.
    for (const name of ["North Dakota", "South Dakota", "Sacramento Valley"])
      assert.equal(area(name).status, "Early", name);
  });

  it("shows each area's visible-lead count from the counted run, nothing internal", () => {
    const rows = new Map(countsRows().map((row: { area_id: string }) => [row.area_id, row]));

    for (const listed of coverageAreas) {
      const row = rows.get(listed.id) as { vis: number; new30: number };
      assert.deepEqual(listed.leads, { visible: row.vis, new30: row.new30, asOf: "2026-12-07" }, listed.name);
    }

    assert.equal(leadCountLine(area("Los Angeles County")), "1,521 leads · 142 added in 30 days");
    assert.equal(leadCountLine({ ...area("Chicago"), leads: undefined }), null);
  });

  it("splits Chicago city from the suburbs without moving any ZIP", () => {
    assert.deepEqual(territoryNames("Chicago"), ["Chicago"]);
    assert.equal(area("Chicago").id, "il-cook-county");
    assert.equal(area("Chicago").status, "Live");
    assert.equal(area("Chicago Suburbs").status, "Expanding");

    for (const city of ["Evanston", "Oak Park", "Naperville"])
      assert.ok(territoryNames("Chicago Suburbs").includes(city), city);
    const city = new Set(area("Chicago").zipPoints.map((point) => point.zip));
    const suburbs = area("Chicago Suburbs").zipPoints.map((point) => point.zip);
    assert.equal(city.size, 66);
    assert.equal(suburbs.length, 48);
    assert.deepEqual(suburbs.filter((zip) => city.has(zip)), []);
    assert.ok(city.has("60601") && suburbs.includes("60201"));
  });

  it("applies the status thresholds", () => {
    assert.equal(earnedStatus({ vis: 101, new30: 26, created30: 19 }), "Expanding"); // San Mateo
    assert.equal(earnedStatus({ vis: 123, new30: 41, created30: 31 }), "Live"); // East Bay
    assert.equal(earnedStatus({ vis: 123, new30: 7, created30: 3 }), "Early"); // Nashville
    assert.equal(earnedStatus({ vis: 9, new30: 9, created30: 9 }), null); // fold
    assert.equal(earnedStatus({ vis: 500, new30: 90, created30: 0 }), "Expanding");

    const [overclaim] = checkAreaStatuses(
      [{ id: "x", name: "X", status: "Live" }],
      [{ area_id: "x", vis: 23, new30: 2, created30: 0 }],
    );

    assert.equal(overclaim.ok, false);
  });
});

describe("expansion metros (New coverage zones until 10 visible leads)", () => {
  const names = expansionAreas.map((metro: { name: string }) => metro.name);
  // Metros whose committed geometry is already on the map (promoted at >= 10 visible leads).
  const listedNames = new Set(coverageAreas.map((listed) => listed.name));
  const promoted = expansionAreas.filter((metro: { name: string }) => listedNames.has(metro.name));

  it("configures every expansion market from the 2026-10-12 brief", () => {
    for (const name of [
      "Boston", "Washington, DC", "Baltimore", "Philadelphia", "Phoenix", "Tucson", "Las Vegas",
      "Reno", "Albuquerque", "Salt Lake City", "Detroit Metro", "Columbus", "Cleveland",
      "St. Louis", "Kansas City", "Kansas City, KS", "Raleigh-Durham", "Charlotte",
      // 2026-10-27: zones (config/zones.yaml) that crossed 10 visible leads.
      "Portland", "Memphis", "Charleston", "Milwaukee", "Richmond", "Northern Virginia",
      // 2026-11-30: zones added to config/zones.yaml after 2026-11-11, and older
      // zones that crossed 10 visible leads with no metro.
      "Cape Cod & Islands", "Worcester", "Pioneer Valley", "New Bedford & Fall River",
      "Fort Myers & Cape Coral", "Daytona Beach", "Gainesville", "Tallahassee", "Pensacola",
      "Northeast Colorado", "Pittsburgh", "Stockton & Modesto", "Northwest Indiana",
      // 2026-12-07: zones added to config/zones.yaml on 2026-12-04, and Fresno (12 visible).
      "Ocala", "Panama City", "Fresno",
    ])
      assert.ok(names.includes(name), name);
  });

  it("keeps each allowlist in its own state, de-duplicated and off the listed areas", () => {
    const listedZips = new Set(
      coverageAreas
        .filter((listed) => !expansionAreaStates[listed.name])
        .flatMap((listed) => listed.zipPoints.map((point) => point.zip)),
    );

    const seen = new Set<string>();

    for (const metro of expansionAreas) {
      assert.ok(metro.zipAllowlist.length >= 10, `${metro.name} ZIPs`);

      for (const zip of metro.zipAllowlist) {
        assert.ok(zipBelongsToState(zip, metro.countyFips[0].slice(0, 2)), `${metro.name} ${zip}`);
        assert.ok(!seen.has(zip), `${zip} in two metros`);
        assert.ok(!listedZips.has(zip), `${metro.name} ${zip} already on a listed area`);
        seen.add(zip);
      }
    }
  });

  it("derives every allowlist from the metro's backend zone (config/zones.yaml)", () => {
    const zones = zonesSnapshot.zones as Record<string, string[]>;
    const entries = expansionZips as unknown as Record<string, { zone: string; zips: string[] }>;

    for (const metro of expansionAreas) {
      const entry = entries[metro.key];
      assert.equal(entry?.zone, metro.zone, `${metro.name} allowlist written for its zone`);
      assert.deepEqual(metro.zipAllowlist, entry.zips);
      const zip3 = zones[metro.zone];
      assert.ok(zip3, `${metro.name} zone ${metro.zone}`);
      assert.deepEqual(metro.zipAllowlist.filter((zip: string) => !zip3.includes(zip.slice(0, 3))), [], metro.name);
    }
  });

  it("shows metros under the threshold only in New coverage zones, never on the map", () => {
    const listedIds = new Set(coverageAreas.map((listed) => listed.id));
    assert.equal(comingSoonMetros.length, expansionAreas.length - promoted.length);

    for (const metro of comingSoonMetros) assert.ok(!listedIds.has(metro.id), metro.name);
    const groups = comingSoonByState();
    // 2026-11-30: zones under 10 visible leads wait here. Delaware fell to 9.
    assert.deepEqual(
      groups.map((group) => group.state),
      ["MA", "CO", "IA", "ID", "WV", "NH", "MT", "DE", "VT", "WY"],
    );

    for (const group of resolvedStateGroups())
      for (const name of group.areaNames) assert.ok(
        !names.includes(name) || promoted.some((metro: { name: string }) => metro.name === name),
        `${name} has a tab while still a new coverage zone`,
      );
  });

  it("counts every expansion metro by its allowlist in the status SQL", () => {
    const targets = countTargets(coverageAreas);
    const boston = targets.find((target: { id: string }) => target.id === "ma-boston");
    assert.equal(boston.zipPoints.length, 40);
    assert.equal(targets.length, coverageAreas.length + expansionAreas.length - promoted.length);
    const rows = new Set(countsRows().map((row: { area_id: string }) => row.area_id));

    for (const target of targets) assert.ok(rows.has(target.id), `fixture row for ${target.id}`);
  });

  it("promotes a metro once its counts earn a label, and demotes it again below 10", () => {
    const withCharleston = (counts: { vis: number }) =>
      countsRows().map((row: { area_id: string }) =>
        row.area_id === "sc-charleston" ? { ...row, ...counts } : row,
      );

    const promotedPlan = planCoverageAreas({ committedAreas: coverageAreas, rows: countsRows() });
    const charleston = promotedPlan.listed.find((config: { name: string }) => config.name === "Charleston");
    assert.equal(charleston.status, "Early"); // 9 added in 30 days by 2026-12-07
    assert.equal(charleston.coverage, "Early coverage");
    assert.deepEqual(
      promotedPlan.comingSoon.map((config: { name: string }) => config.name),
      comingSoonMetros.map((metro) => metro.name),
    );

    const demoted = planCoverageAreas({ committedAreas: coverageAreas, rows: withCharleston({ vis: 9 }) });
    assert.ok(demoted.comingSoon.some((config: { name: string }) => config.name === "Charleston"));
    assert.ok(!demoted.listed.some((config: { name: string }) => config.name === "Charleston"));

    // Without counts, a metro stays listed only if its geometry is committed.
    const uncounted = planCoverageAreas({ committedAreas: coverageAreas });
    assert.equal(uncounted.listed.find((config: { name: string }) => config.name === "Charleston").status, "Early");
    const withoutGeometry = coverageAreas.filter((listed) => listed.id !== "sc-charleston");
    assert.ok(planCoverageAreas({ committedAreas: withoutGeometry }).comingSoon.some(
      (config: { name: string }) => config.name === "Charleston",
    ));
  });

  it("flags a backend zone with 10+ visible leads and no listed area", () => {
    const zones = { la_county: ["900"], toledo: ["436"], dayton: ["453"] };

    const rows = [
      { area_id: "zone:la_county", vis: 1700 },
      { area_id: "zone:toledo", vis: 12 },
      { area_id: "zone:dayton", vis: 9 },
    ];

    assert.deepEqual(unlistedZones(coverageAreas, rows, zones), [{ zone: "toledo", vis: 12 }]);
  });

  it("stops a counted run when a core area falls under 10 visible", () => {
    const rows = countsRows().map((row: { area_id: string }) =>
      row.area_id === "la-new-orleans" ? { ...row, vis: 9 } : row,
    );

    const plan = planCoverageAreas({ committedAreas: coverageAreas, rows });
    assert.deepEqual(plan.thinCore.map((entry: { name: string }) => entry.name), ["New Orleans"]);
    assert.throws(
      () => planCoverageAreas({ committedAreas: coverageAreas, rows: rows.filter(
        (row: { area_id: string }) => row.area_id !== "ma-boston",
      ) }),
      /no row for Boston/,
    );
  });

  it("gives a promoted metro its state tab, joining an existing state when there is one", () => {
    const boston = { ...area("Chicago"), id: "ma-boston", name: "Boston" };
    const columbus = { ...area("Chicago"), id: "oh-columbus", name: "Columbus" };
    const areas = [...coverageAreas, boston, columbus];

    const states = {
      Boston: { state: "MA", stateLabel: "Massachusetts" },
      Columbus: { state: "OH", stateLabel: "Ohio" },
    };

    const groups = resolvedStateGroups(stateGroups, areas, states);
    assert.deepEqual(groups.find((group) => group.id === "MA")?.areaNames, ["Boston"]);
    assert.deepEqual(groups.find((group) => group.id === "OH")?.areaNames, ["Cincinnati", "Columbus"]);
    assert.equal(metroLine(groups.find((group) => group.id === "OH")!), "Cincinnati, Columbus");
    assert.equal(metroLine(groups.find((group) => group.id === "MA")!), "Boston");
    assert.equal(metroLine(stateGroups.find((group) => group.id === "OH")!), "Cincinnati");
    assert.deepEqual(groups.slice(0, 4).map((group) => group.id), ["CA", "NY", "TX", "FL"]);
    assert.ok(groups.findIndex((group) => group.id === "MA") < groups.findIndex((group) => group.id === "IN"));
    // The static config is not mutated.
    assert.deepEqual(stateGroups.find((group) => group.id === "OH")?.areaNames, ["Cincinnati"]);
    assert.equal(withExpansionAreas(stateGroups, coverageAreas, {}).length, stateGroups.length);
    assert.deepEqual(
      comingSoonByState(comingSoonMetros, areas).flatMap((group) => group.metros.map((metro) => metro.name))
        .filter((name) => name === "Boston" || name === "Columbus"),
      [],
    );
  });
});

describe("generator merge", () => {
  it("syncs labels from config, keeps geometry, and drops unconfigured areas", () => {
    const configured = generatorAreas.filter((candidate: { name: string }) =>
      ["Houston", "North Dakota"].includes(candidate.name),
    );

    const houston = area("Houston");

    const existing = [
      { ...houston, status: "Expanding", name: "Old Houston" },
      { ...area("North Dakota") },
      { ...houston, id: "fl-manatee-county", name: "Manatee County" },
    ];

    const merged = mergeCoverageAreas(existing, [], configured);
    assert.deepEqual(merged.map((candidate: CoverageArea) => candidate.id), ["nd-north-dakota", "tx-harris-fort-bend"]);
    const mergedHouston = merged.find((candidate: CoverageArea) => candidate.id === "tx-harris-fort-bend");
    assert.equal(mergedHouston.name, "Houston");
    assert.equal(mergedHouston.status, "Live");
    assert.deepEqual(mergedHouston.zipPoints, houston.zipPoints);
  });

  it("keeps area ids stable for renamed tiles that feed coverage-bounds", () => {
    const dfw = generatorAreas.find((candidate: { name: string }) => candidate.name === "Dallas-Fort Worth");
    assert.equal(areaId(dfw), "tx-dallas-tarrant");
    assert.equal(zipBelongsToState("07030", "36"), false);
    assert.equal(zipBelongsToState("41011", "39"), false);
    assert.equal(zipBelongsToState("70130", "22"), true);
  });
});

describe("territoryLabelPoints", () => {
  const namedTerritories = (area: CoverageArea) =>
    area.territories.filter((territory) => territory.name !== "Surrounding ZIPs");

  it("labels each major city once and never the catch-all ZIPs", () => {
    for (const area of coverageAreas) {
      const points = territoryLabelPoints(area);
      const names = points.map((point) => point.name);
      assert.equal(new Set(names).size, names.length, area.name);
      assert.ok(!names.includes("Surrounding ZIPs"), area.name);
      assert.equal(
        points.length,
        Math.min(8, namedTerritories(area).length),
        area.name,
      );
    }
  });

  it("keeps the largest cities and ranks them first", () => {
    const area = coverageAreas.find((candidate) => candidate.id === "ca-los-angeles-county");
    assert.ok(area);
    assert.equal(territoryLabelPoints(area)[0].name, "Los Angeles");
  });

  it("adds a small active city, but not an active catch-all", () => {
    const area = coverageAreas.find((candidate) => candidate.id === "ca-los-angeles-county");
    assert.ok(area);
    const defaults = new Set(territoryLabelPoints(area).map((point) => point.id));
    const small = area.territories.find((territory) => !defaults.has(territory.id));
    assert.ok(small);
    const points = territoryLabelPoints(area, small.id);
    assert.equal(points.length, 9);
    assert.ok(points.some((point) => point.id === small.id));

    const phoenix = coverageAreas.find((candidate) => candidate.id === "az-phoenix");
    assert.ok(phoenix);

    const remainder = phoenix.territories.find(
      (territory) => territory.name === "Surrounding ZIPs",
    );

    assert.ok(remainder);
    assert.deepEqual(
      territoryLabelPoints(phoenix, remainder.id),
      territoryLabelPoints(phoenix),
    );
  });

  it("places each label on one of the city's own ZIP centroids", () => {
    for (const area of coverageAreas) {
      for (const point of territoryLabelPoints(area)) {
        const territory = area.territories.find((candidate) => candidate.id === point.id);
        assert.ok(territory);

        const ownZip = area.zipPoints.some(
          (zip) =>
            territory.zips.includes(zip.zip) &&
            zip.lon === point.lon &&
            zip.lat === point.lat,
        );

        assert.ok(ownZip, `${area.name} / ${point.name}`);
      }
    }
  });
});

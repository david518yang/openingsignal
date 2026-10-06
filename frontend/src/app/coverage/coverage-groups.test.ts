import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { coverageAreas, type CoverageArea } from "@/components/landing/coverage-data";
import {
  areaForName,
  areasForState,
  resolvedStateGroups,
  stateGroups,
  stateMetroLines,
} from "./coverage-groups";
// Generator and status-check helpers (plain ESM scripts, guarded main()).
import {
  areaId,
  areas as generatorAreas,
  mergeCoverageAreas,
  zipBelongsToState,
} from "../../../scripts/generate-coverage-data.mjs";
import { checkAreaStatuses, earnedStatus } from "../../../scripts/coverage-area-counts.mjs";

const stateFipsByGroupId: Record<string, string> = {
  CA: "06", CO: "08", FL: "12", GA: "13", IL: "17", IN: "18", KY: "21", LA: "22", MA: "25",
  NY: "36", ND: "38", OH: "39", SD: "46", TN: "47", TX: "48", WA: "53",
};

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
    const listed = new Set(stateGroups.flatMap((group) => group.areaNames));
    const orphans = coverageAreas.map((candidate) => candidate.name).filter((name) => !listed.has(name));
    assert.deepEqual(orphans, []);
  });

  it("fails closed instead of showing Los Angeles for an unknown name", () => {
    assert.equal(areaForName("Nowhere County"), undefined);
    const group = { id: "XX", label: "Test", areaNames: ["Nowhere County", "Houston"] };
    assert.deepEqual(areasForState(group).map((candidate) => candidate.name), ["Houston"]);
    const empty = { id: "YY", label: "Empty", areaNames: ["Nowhere County"] };
    assert.deepEqual(resolvedStateGroups([empty, group]).map((candidate) => candidate.id), ["XX"]);
    assert.ok(!areasForState(group).some((candidate) => candidate.id === "ca-los-angeles-county"));
  });

  it("has a metro line and an outline icon for every state tab", () => {
    for (const group of stateGroups) {
      assert.ok(stateMetroLines[group.id], `${group.id} metro line`);
      const icon = path.join(process.cwd(), "public/icons/states", `outline-${group.id.toLowerCase()}.svg`);
      assert.ok(fs.existsSync(icon), `${group.id} icon at ${icon}`);
    }
    assert.match(stateMetroLines.TX, /Fort Worth/);
    assert.match(stateMetroLines.CO, /Colorado Springs/);
    assert.doesNotMatch(stateMetroLines.FL, /and more/);
  });

  it("keeps every area's ZIPs inside its own state", () => {
    for (const group of stateGroups) {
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
    assert.equal(area("Southwest & First Coast").status, "Early");
    assert.equal(area("Other Indiana Cities").status, "Early");
    assert.equal(area("Upstate New York").status, "Early");
  });

  it("only claims a status the production counts support", () => {
    const fixture = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "test/fixtures/coverage-area-counts-20261006.json"), "utf8"),
    );
    const results = checkAreaStatuses(coverageAreas, fixture.rows);
    assert.deepEqual(results.filter((result: { ok: boolean }) => !result.ok), []);
    // The over-claims the review found are gone.
    assert.equal(area("North Bay").status, "Early");
    assert.equal(area("Central Coast").status, "Early");
    assert.equal(area("Kern & South Valley").status, "Expanding");
    for (const name of ["Nashville", "Louisville", "Cincinnati", "Sacramento Valley"])
      assert.equal(area(name).status, "Early", name);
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

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  compareCoverage,
  formatDriftTable,
  stateForAreaId,
  summarizeCommittedCoverage,
  summarizeProductionGeography,
} from "./coverage-drift";

const committedAreas = [
  {
    id: "sd-south-dakota",
    territories: [
      { name: "Sioux Falls", zips: ["57104", "57105"] },
      { name: "Aberdeen", zips: ["57401"] },
    ],
    zipPoints: [{ zip: "57104" }, { zip: "57105" }, { zip: "57401" }],
  },
  {
    id: "nd-north-dakota",
    territories: [{ name: "Fargo", zips: ["58102"] }],
    zipPoints: [{ zip: "58102" }],
  },
  {
    id: "nyc-borough-counties",
    territories: [{ name: "Manhattan", zips: ["10001"] }],
    zipPoints: [{ zip: "10001" }],
  },
];

describe("coverage-drift", () => {
  it("maps area ids to states, including the nyc prefix", () => {
    assert.equal(stateForAreaId("sd-south-dakota"), "SD");
    assert.equal(stateForAreaId("ca-los-angeles-county"), "CA");
    assert.equal(stateForAreaId("nyc-borough-counties"), "NY");
  });

  it("summarizes production rows with normalized, sorted, de-duplicated geography", () => {
    const summary = summarizeProductionGeography([
      { state: "sd", city: " Sioux Falls ", zip_code: "57105" },
      { state: "SD", city: "Sioux  Falls", zip_code: "57104" },
      { state: "SD", city: "Watertown", zip_code: "57201-1234" },
      { state: "SD", city: "", zip_code: "57104" },
      { state: null, city: "Nowhere", zip_code: "00000" },
    ]);

    assert.deepEqual(Object.keys(summary), ["SD"]);
    assert.deepEqual(summary.SD, {
      zips: ["57104", "57105"],
      cities: ["Sioux Falls", "Watertown"],
      rows: 4,
    });
  });

  it("summarizes committed areas per state", () => {
    const summary = summarizeCommittedCoverage(committedAreas);
    assert.deepEqual(Object.keys(summary), ["ND", "NY", "SD"]);
    assert.deepEqual(summary.SD.zips, ["57104", "57105", "57401"]);
    assert.deepEqual(summary.SD.cities, ["Aberdeen", "Sioux Falls"]);
  });

  it("reports no drift when production-derived states match", () => {
    const committed = summarizeCommittedCoverage(committedAreas);

    const production = summarizeProductionGeography([
      { state: "SD", city: "Sioux Falls", zip_code: "57104" },
      { state: "SD", city: "Sioux Falls", zip_code: "57105" },
      { state: "SD", city: "Aberdeen", zip_code: "57401" },
      { state: "ND", city: "Fargo", zip_code: "58102" },
    ]);

    const report = compareCoverage(committed, production);
    assert.equal(report.drift, false);
    assert.deepEqual(report.driftStates, []);
  });

  it("flags added and removed ZIPs/cities only for production-derived states", () => {
    const committed = summarizeCommittedCoverage(committedAreas);

    const production = summarizeProductionGeography([
      { state: "SD", city: "Sioux Falls", zip_code: "57104" },
      { state: "SD", city: "Watertown", zip_code: "57201" },
      { state: "ND", city: "Fargo", zip_code: "58102" },
      { state: "NY", city: "Brooklyn", zip_code: "11201" },
    ]);

    const report = compareCoverage(committed, production);
    assert.equal(report.drift, true);
    assert.deepEqual(report.driftStates, ["SD"]);
    const sd = report.states.find((entry) => entry.state === "SD");
    assert.ok(sd);
    assert.deepEqual(sd.addedZips, ["57201"]);
    assert.deepEqual(sd.removedZips, ["57105", "57401"]);
    assert.deepEqual(sd.addedCities, ["Watertown"]);
    assert.deepEqual(sd.removedCities, ["Aberdeen"]);
    const ny = report.states.find((entry) => entry.state === "NY");
    assert.ok(ny);
    assert.equal(ny.productionDerived, false);
    assert.equal(ny.drift, false);
    assert.deepEqual(ny.addedZips, ["11201"]);
  });

  it("treats geography-excluded ZIPs as explained rather than drift", () => {
    const committed = summarizeCommittedCoverage(committedAreas);

    const production = summarizeProductionGeography([
      { state: "SD", city: "Sioux Falls", zip_code: "57104" },
      { state: "SD", city: "Sioux Falls", zip_code: "57105" },
      { state: "SD", city: "Sioux Falls", zip_code: "57056" },
      { state: "SD", city: "Aberdeen", zip_code: "57401" },
      { state: "ND", city: "Fargo", zip_code: "58102" },
    ]);

    const report = compareCoverage(committed, production, {
      excludedZips: { "57056": "ZCTA outside the Sioux Falls place polygon" },
    });

    assert.equal(report.drift, false);
    const sd = report.states.find((entry) => entry.state === "SD");
    assert.deepEqual(sd?.excludedZips, [
      { zip: "57056", reason: "ZCTA outside the Sioux Falls place polygon" },
    ]);
  });

  it("renders a deterministic markdown table", () => {
    const committed = summarizeCommittedCoverage(committedAreas);

    const production = summarizeProductionGeography([
      { state: "SD", city: "Sioux Falls", zip_code: "57104" },
    ]);

    const table = formatDriftTable(compareCoverage(committed, production));
    const lines = table.split("\n");
    assert.equal(lines.length, 2 + 3);
    assert.match(lines[2], /^\| ND \| production \| 1\/1 \| 0\/0 \(0\) \| - \| 58102 \| - \| Fargo \| YES \|$/);
    assert.match(lines[3], /^\| NY \| geography \| .* \| n\/a \|$/);
    assert.match(lines[4], /^\| SD \| production \| 3\/2 \| 1\/1 \(1\) \| - \| 57105, 57401 \| - \| Aberdeen \| YES \|$/);
  });
});

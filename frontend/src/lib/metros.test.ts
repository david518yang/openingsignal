import assert from "node:assert/strict";
import { test } from "node:test";
import { coverageAreas } from "@/components/landing/coverage-data";
import { metroRecordsFromAreas } from "@/lib/metro-records";
import metroRecords from "@/lib/metros.generated.json";
import { METROS, metroZips, metrosForZip, metrosForZips, zipsForMetros } from "@/lib/metros";

test("metros.generated.json matches the /coverage areas exactly (run npm run metros:generate)", () => {
  assert.deepEqual(metroRecords, metroRecordsFromAreas(coverageAreas));
  assert.equal(METROS.length, coverageAreas.length);
});

test("Los Angeles County and Orange County are separate metros", () => {
  assert.ok(METROS.some((metro) => metro.id === "ca-los-angeles-county"));
  assert.ok(METROS.some((metro) => metro.id === "ca-orange-county"));
  assert.equal(METROS.find((metro) => metro.id === "ma-boston")?.zipCount, metroZips("ma-boston").length);
});

test("a ZIP outside every metro is reported, not counted", () => {
  const cover = metrosForZips(["99999", "02108"]);

  assert.deepEqual(cover.metroIds, ["ma-boston"]);
  assert.deepEqual(cover.unknownZips, ["99999"]);
  assert.deepEqual(metrosForZips([]), { metroIds: [], unknownZips: [] });
});

test("a border ZIP alone counts as one metro", () => {
  assert.deepEqual(metrosForZip("90630"), ["ca-los-angeles-county", "ca-orange-county"]);
  assert.equal(metrosForZips(["90630"]).metroIds.length, 1);
});

test("a border ZIP joins the metro another ZIP already forces", () => {
  // 92705 is Orange County only; 90630 sits in LA and Orange.
  assert.deepEqual(metrosForZips(["92705", "90630"]).metroIds, ["ca-orange-county"]);
  // 90012 is LA only.
  assert.deepEqual(metrosForZips(["90012", "90630"]).metroIds, ["ca-los-angeles-county"]);
  assert.deepEqual(metrosForZips(["90012", "92705", "90630"]).metroIds, [
    "ca-los-angeles-county",
    "ca-orange-county",
  ]);
});

test("border ZIPs alone pick the metro that covers the most of them", () => {
  // 90630 and 90631 are LA|Orange; 92880 is Orange|Riverside. Orange covers all three.
  assert.deepEqual(metrosForZips(["90630", "90631", "92880"]).metroIds, ["ca-orange-county"]);
});

test("a whole metro's ZIPs count as that one metro", () => {
  for (const id of ["ca-los-angeles-county", "ca-orange-county", "ca-san-francisco-county", "ma-boston"]) {
    assert.deepEqual(metrosForZips(metroZips(id)).metroIds, [id], id);
  }

  assert.equal(zipsForMetros(["ca-los-angeles-county", "ca-orange-county"]).length,
    new Set([...metroZips("ca-los-angeles-county"), ...metroZips("ca-orange-county")]).size);
});

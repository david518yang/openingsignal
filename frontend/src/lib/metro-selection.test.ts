import assert from "node:assert/strict";
import { test } from "node:test";
import { keptZips, searchMetros, toggleMetroSelection } from "@/lib/metro-selection";
import { METROS } from "@/lib/metros";

test("the picker refuses a metro past the plan limit", () => {
  assert.deepEqual(toggleMetroSelection([], "ma-boston", 1), ["ma-boston"]);
  assert.deepEqual(toggleMetroSelection(["ma-boston"], "il-cook-county", 1), ["ma-boston"]);
  assert.deepEqual(toggleMetroSelection(["ma-boston"], "ma-boston", 1), []);
  assert.deepEqual(toggleMetroSelection(["a", "b"], "c", Infinity), ["a", "b", "c"]);
});

test("metro search matches name, market and state words", () => {
  const ids = (query: string) => searchMetros(METROS, query).map((metro) => metro.id);

  assert.ok(ids("orange").includes("ca-orange-county"));
  assert.ok(ids("los angeles").includes("ca-los-angeles-county"));
  assert.deepEqual(ids("zzzz"), []);
  assert.equal(ids("  ").length, METROS.length);
});

test("unticked ZIPs leave the saved list", () => {
  assert.deepEqual(keptZips(["02108", "02109", "02110"], new Set(["02109"])), ["02108", "02110"]);
});

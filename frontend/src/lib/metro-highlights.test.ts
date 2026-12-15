import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import {
  DEFAULT_SUGGESTIONS,
  highlightedMetroIds,
  mainZips,
  mainZipsText,
  metroMapSrc,
  SHOWN_ZIPS,
  metroSuggestions,
  pickMetro,
} from "@/lib/metro-highlights";
import { METROS, metroZips } from "@/lib/metros";

test("every metro has a density rank, main ZIPs inside it, and both maps", () => {
  assert.deepEqual([...highlightedMetroIds()].sort(), METROS.map((metro) => metro.id).sort());

  for (const metro of METROS) {
    const zips = mainZips(metro.id);
    const inMetro = new Set(metroZips(metro.id));

    assert.ok(zips.length > 0, metro.id);
    assert.ok(zips.every((zip) => inMetro.has(zip)), metro.id);

    for (const size of ["sm", "lg"] as const) {
      assert.ok(existsSync(join(process.cwd(), "public", metroMapSrc(metro.id, size))), `${metro.id} ${size}`);
    }
  }
});

test("before typing, the open search lists the densest metros", () => {
  const ids = metroSuggestions(METROS, "  ").map((metro) => metro.id);

  assert.equal(ids.length, DEFAULT_SUGGESTIONS);
  assert.equal(ids[0], "ca-los-angeles-county");
  assert.ok(ids.includes("nyc-borough-counties"));
});

test("picked metros leave the suggestions", () => {
  const picked = ["ca-los-angeles-county", "nyc-borough-counties"];
  const ids = metroSuggestions(METROS, "", picked).map((metro) => metro.id);

  assert.equal(ids.length, DEFAULT_SUGGESTIONS);
  assert.ok(ids.every((id) => !picked.includes(id)));
  assert.ok(!metroSuggestions(METROS, "los angeles", picked).some((metro) => metro.id === picked[0]));
});

test("typing matches the query, densest first", () => {
  const ids = metroSuggestions(METROS, "san").map((metro) => metro.id);

  assert.ok(ids.includes("ca-san-diego-county"));
  assert.ok(ids.includes("tx-bexar-comal"));
  assert.ok(ids.indexOf("ca-san-diego-county") < ids.indexOf("tx-bexar-comal"));
  assert.deepEqual(metroSuggestions(METROS, "zzzz"), []);
});

test("a one-metro plan swaps its metro; bigger plans add up to the limit", () => {
  assert.deepEqual(pickMetro([], "a", 1), ["a"]);
  assert.deepEqual(pickMetro(["a"], "b", 1), ["b"]);
  assert.deepEqual(pickMetro(["a"], "a", 1), ["a"]);
  assert.deepEqual(pickMetro(["a"], "b", 5), ["a", "b"]);
  assert.deepEqual(pickMetro(["a", "b"], "a", 5), ["a", "b"]);
  assert.deepEqual(pickMetro(["a", "b"], "c", 2), ["a", "b"]);
});

test("main ZIP text shows the first few ZIPs and ends with an ellipsis when there are more", () => {
  const shown = mainZips("ca-los-angeles-county").slice(0, SHOWN_ZIPS);

  assert.equal(shown.length, SHOWN_ZIPS);
  assert.equal(mainZipsText("ca-los-angeles-county", 279), `${shown.join(", ")} …`);
  assert.equal(mainZipsText("ca-los-angeles-county", SHOWN_ZIPS), shown.join(", "));
});

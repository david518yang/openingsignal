import assert from "node:assert/strict";
import { test } from "node:test";
import { createPinRowCache, PIN_CACHE_TTL_MS, PIN_CACHE_STALE_MAX_MS } from "./pin-row-cache";
import { visibleLeadRowsForAccess } from "./lead-kind";
import { filterRowsByZip } from "./restaurant-pins-filters";

test("food-only requests never depend on retail and keep exact territory scope", async () => {
  const requests: string[] = [];
  const cache = createPinRowCache(async table => {
    requests.push(table);
    if (table === "retail_leads_prod") throw new Error("retail unavailable");
    return [{ id: "food", zip_code: "90001" }, { id: "store", zip_code: "90001", restaurant_type: "food_market" }, { id: "elsewhere", zip_code: "90002" }];
  });
  const rows = await cache.get();
  assert.deepEqual(filterRowsByZip(visibleLeadRowsForAccess(rows, {}), ["90001"]).map(row => row.id), ["food"]);
  assert.deepEqual(requests, ["restaurants_prod"]);
  await assert.rejects(cache.get(Date.now(), "all"), /retail unavailable/);
  assert.equal((await cache.get()).length, 3);
});

test("all and retail retain store-format food rows and shared UUID precedence", async () => {
  const cache = createPinRowCache(async table => table === "restaurants_prod"
    ? [{ id: "shared", zip_code: "90001" }, { id: "store", zip_code: "90001", restaurant_type: "food_market" }]
    : [{ id: "shared", zip_code: "90001" }, { id: "retail", zip_code: "90001" }]);
  const rows = await cache.get(Date.now(), "all");
  assert.equal(rows.length, 3);
  assert.equal(rows.find(row => row.id === "shared")?.source_table, "restaurants_prod");
  assert.deepEqual(visibleLeadRowsForAccess(rows, { vertical: "retail" }).map(row => row.id).sort(), ["retail", "store"]);
});

test("concurrent cold requests share one complete fetch per table", async () => {
  const requests: string[] = [];
  const cache = createPinRowCache(async table => {
    requests.push(table);
    await new Promise(resolve => setTimeout(resolve, 1));
    return [{ id: table }];
  });
  const [food, all, retail] = await Promise.all([cache.get(), cache.get(Date.now(), "all"), cache.get(Date.now(), "retail")]);
  assert.deepEqual(requests, ["restaurants_prod", "retail_leads_prod"]);
  assert.equal(food.length, 1);
  assert.equal(all.length, 2);
  assert.equal(retail.length, 2);
});

test("failed refresh retains last complete snapshot only inside the stale window", async () => {
  let now = 0;
  let fail = false;
  const cache = createPinRowCache(async () => {
    if (fail) throw new Error("statement timeout");
    return [{ id: "complete" }];
  }, () => now);
  await cache.get();
  fail = true;
  now = PIN_CACHE_TTL_MS + 1;
  assert.deepEqual((await cache.get()).map(row => row.id), ["complete"]);
  now = PIN_CACHE_STALE_MAX_MS + 1;
  await assert.rejects(cache.get(), /statement timeout/);
});

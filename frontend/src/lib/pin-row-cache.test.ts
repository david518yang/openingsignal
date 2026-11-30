import assert from "node:assert/strict";
import { test } from "node:test";
import { createPinRowCache, PIN_CACHE_TTL_MS, PIN_CACHE_STALE_MAX_MS } from "./pin-row-cache";
import { visibleLeadRowsForAccess } from "./lead-kind";
import { filterRowsByZip } from "./restaurant-pins-filters";
import { boundedPinZipScope } from "./restaurant-pins-filters";

test("territory scopes are canonical and bound raw PostgREST filter input", () => {
  assert.deepEqual(boundedPinZipScope(["90002", " 90001 ", "90002"]), ["90001", "90002"]);
  assert.deepEqual(boundedPinZipScope(["90001,90002"]), []);
  assert.deepEqual(boundedPinZipScope(["90001*),id.gt.0"]), []);
  assert.deepEqual(boundedPinZipScope(Array.from({ length: 101 }, (_, i) => String(90000 + i))), []);
});

test("territories have separate complete snapshots and share only identical scopes", async () => {
  const reads: string[] = [];

  const cache = createPinRowCache<string>(async (_table, scope) => {
    reads.push(scope!);

    return [{ id: scope! }];
  }, Date.now, scope => scope!);

  const [a, same, b] = await Promise.all([cache.get(0, undefined, "90001"), cache.get(0, undefined, "90001"), cache.get(0, undefined, "90002")]);
  assert.deepEqual(reads, ["90001", "90002"]);
  assert.deepEqual(a, same);
  assert.equal(b[0].id, "90002");
});

test("territory cache evicts old snapshots instead of growing without limit", async () => {
  let reads = 0;

  const cache = createPinRowCache<string>(async (_table, scope) => {
    reads++;

    return [{ id: scope! }];
  }, Date.now, scope => scope!);

  for (let i = 0; i < 33; i++) await cache.get(0, undefined, String(i));
  await cache.get(0, undefined, "0");
  assert.equal(reads, 34);
});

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

test("refreshes use the current request context without retaining an old session", async () => {
  let now = 0;
  const contexts: Array<string | undefined> = [];

  const cache = createPinRowCache<string>(async (_table, context) => {
    contexts.push(context);

    return [{ id: "food" }];
  }, () => now);

  await cache.get(now, undefined, "first-session");
  await cache.get(now, undefined, "second-session");
  assert.deepEqual(contexts, ["first-session"]);
  now = PIN_CACHE_STALE_MAX_MS + 1;
  await cache.get(now, undefined, "third-session");
  assert.deepEqual(contexts, ["first-session", "third-session"]);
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

test("stale copy is served at once with one serial background refresh", async () => {
  let now = 0;
  let version = 0;
  let active = 0;
  let maxActive = 0;
  const requests: string[] = [];
  let release: (() => void) | null = null;

  const cache = createPinRowCache(async table => {
    requests.push(table);
    active += 1;
    maxActive = Math.max(maxActive, active);

    if (version > 0) await new Promise<void>(resolve => { release = resolve; });
    active -= 1;

    return [{ id: `${table}-${version}` }];
  }, () => now);

  await cache.get(now, "all");
  version = 1;
  now = PIN_CACHE_TTL_MS + 1;
  const [first, second] = await Promise.all([cache.get(now, "all"), cache.get(now, "all")]);
  assert.deepEqual(first.map(row => row.id).sort(), ["restaurants_prod-0", "retail_leads_prod-0"]);
  assert.deepEqual(second.map(row => row.id).sort(), ["restaurants_prod-0", "retail_leads_prod-0"]);

  // One refresh per table, and retail waits for food.
  for (let i = 0; i < 2; i += 1) {
    while (!release) await new Promise(resolve => setImmediate(resolve));
    const done: () => void = release;
    release = null;
    done();
  }

  while (requests.length < 4 || active > 0) await new Promise(resolve => setImmediate(resolve));
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(requests, ["restaurants_prod", "retail_leads_prod", "restaurants_prod", "retail_leads_prod"]);
  assert.equal(maxActive, 1);
  assert.deepEqual((await cache.get(now, "all")).map(row => row.id).sort(), ["restaurants_prod-1", "retail_leads_prod-1"]);
});

test("failed background refresh keeps the old rows and does not throw", async () => {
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
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual((await cache.get()).map(row => row.id), ["complete"]);
});

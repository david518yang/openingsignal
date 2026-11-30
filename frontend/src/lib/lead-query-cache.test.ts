import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import type { QueryClient } from "@tanstack/react-query";
import {
  LEAD_CACHE_FRESH_MS,
  createLeadQueryClient,
  leadListKey,
  leadPinsKey,
  readCached,
  syncLeadCacheUser,
} from "./lead-query-cache";

// Each cached query holds a 10-minute GC timer; clear so the run can exit.
const clients: QueryClient[] = [];

const newClient = () => {
  const client = createLeadQueryClient();
  clients.push(client);

  return client;
};

afterEach(() => clients.splice(0).forEach((client) => client.clear()));

test("ZIP order does not change the cache key", () => {
  assert.deepEqual(
    leadListKey({ zips: ["90210", "90049"], vertical: undefined, sort: undefined }),
    leadListKey({ zips: ["90049", "90210"], vertical: "food", sort: "default" })
  );
  assert.deepEqual(
    leadPinsKey({ zips: ["2", "1"], vertical: "retail" }),
    leadPinsKey({ zips: ["1", "2"], vertical: "retail" })
  );
});

test("vertical and server sort are separate scopes", () => {
  const base = { zips: ["90049"], vertical: "food", sort: undefined };
  assert.notDeepEqual(leadListKey(base), leadListKey({ ...base, vertical: "retail" }));
  assert.notDeepEqual(leadListKey(base), leadListKey({ ...base, sort: "recently_updated" }));
});

test("readCached reports freshness from the write time", () => {
  const client = newClient();
  const key = leadPinsKey({ zips: ["90049"], vertical: undefined });
  assert.equal(readCached(client, key), null);
  client.setQueryData(key, { pins: [] }, { updatedAt: 1_000 });
  assert.equal(readCached(client, key, 1_000 + LEAD_CACHE_FRESH_MS - 1)?.fresh, true);
  assert.equal(readCached(client, key, 1_000 + LEAD_CACHE_FRESH_MS)?.fresh, false);
});

test("a user change or sign-out clears every cached scope", () => {
  const client = newClient();
  const key = leadPinsKey({ zips: ["90049"], vertical: undefined });
  syncLeadCacheUser("user-a", client);
  client.setQueryData(key, { pins: [] });
  syncLeadCacheUser("user-a", client);
  assert.notEqual(readCached(client, key), null);
  syncLeadCacheUser("user-b", client);
  assert.equal(readCached(client, key), null);
  client.setQueryData(key, { pins: [] });
  syncLeadCacheUser(null, client);
  assert.equal(readCached(client, key), null);
});

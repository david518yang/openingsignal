import test from "node:test";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { freshSalesforceFetch } from "./fresh-fetch";
import { SupabaseStore } from "./store";

test("connection reads see a completed callback instead of a cached missing connection", async (t) => {
  let connected = false;
  const requests: RequestInit[] = [];
  t.mock.method(globalThis, "fetch", async (_input: unknown, init: RequestInit) => {
    requests.push(init);

    return Response.json(connected && init.cache === "no-store"
      ? { id: "connection", team_id: "team", status: "connected" }
      : null);
  });

  const db = createClient("https://example.supabase.co", "test-key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: freshSalesforceFetch },
  });

  const store = new SupabaseStore(db);
  assert.equal(await store.connection("team"), null);
  connected = true;
  assert.equal((await store.connection("team"))?.status, "connected");
  assert.equal(requests.length, 2);

  for (const request of requests) {
    assert.equal(request.cache, "no-store");
    assert.equal(new Headers(request.headers).get("apikey"), "test-key");
  }
});

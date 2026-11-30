import assert from "node:assert/strict";
import { mock, test } from "node:test";

mock.module("server-only", { namedExports: {} });

const { createServerClient, createServiceRoleClient } = await import("../src/lib/supabase-server.ts");

const ENV_NAMES = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_SECRET_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
];

function configure(t, overrides = {}) {
  const prior = Object.fromEntries(ENV_NAMES.map((name) => [name, process.env[name]]));

  const values = {
    NEXT_PUBLIC_SUPABASE_URL: "https://supabase.test",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_browser_test",
    SUPABASE_SECRET_KEY: "sb_secret_server_test",
    SUPABASE_SERVICE_ROLE_KEY: "legacy-must-not-be-used",
    ...overrides,
  };

  for (const name of ENV_NAMES) {
    if (values[name] === undefined) delete process.env[name];
    else process.env[name] = values[name];
  }

  t.after(() => {
    for (const name of ENV_NAMES) {
      if (prior[name] === undefined) delete process.env[name];
      else process.env[name] = prior[name];
    }
  });
}

test("privileged server requests use the new secret and retain the custom fetcher", async (t) => {
  configure(t, { SUPABASE_SERVICE_ROLE_KEY: undefined });
  const requests = [];

  const db = createServiceRoleClient(async (_url, init) => {
    requests.push(new Headers(init?.headers));

    return Response.json([]);
  });

  const result = await db.from("restaurants_prod").select("id").limit(0);
  assert.equal(result.error, null);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].get("apikey"), "sb_secret_server_test");
});

test("user requests keep the publishable key and the caller's JWT", async (t) => {
  configure(t);
  const requests = [];
  t.mock.method(globalThis, "fetch", async (_url, init) => {
    requests.push(new Headers(init?.headers));

    return Response.json([]);
  });
  await createServerClient("user-session-jwt").from("restaurants_prod").select("id").limit(0);
  assert.equal(requests[0].get("apikey"), "sb_publishable_browser_test");
  assert.equal(requests[0].get("authorization"), "Bearer user-session-jwt");
});

test("a legacy variable cannot silently restore privileged access", (t) => {
  configure(t, { SUPABASE_SECRET_KEY: undefined });
  assert.throws(() => createServiceRoleClient(), /SUPABASE_SECRET_KEY must be set/);
});

test("user requests never fall back to the server secret", (t) => {
  configure(t, { NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: undefined });
  assert.throws(() => createServerClient(), /NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY must be set/);
});

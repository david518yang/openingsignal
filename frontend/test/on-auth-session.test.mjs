import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { createClient } from "@supabase/supabase-js";

const { onAuthSession } = await import("../src/lib/on-auth-session.ts");
const KEY = "test-session";
const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");

function storedSession(expiresAt) {
  return {
    access_token: `${encode({ alg: "HS256", typ: "JWT" })}.${encode({ sub: "u1", exp: expiresAt })}.c2ln`,
    refresh_token: "refresh",
    token_type: "bearer",
    expires_in: 3600,
    expires_at: expiresAt,
    user: { id: "u1", email: "payer@example.com" },
  };
}

/** The real supabase-js client, with only storage and the network replaced. */
function clientWith(session) {
  const store = new Map(session ? [[KEY, JSON.stringify(session)]] : []);
  const now = Math.floor(Date.now() / 1000);

  return createClient("https://example.supabase.co", "publishable", {
    auth: {
      storageKey: KEY,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storage: {
        getItem: (key) => store.get(key) ?? null,
        setItem: (key, value) => void store.set(key, value),
        removeItem: (key) => void store.delete(key),
      },
    },
    global: {
      fetch: async (url) =>
        Response.json(String(url).includes("/token") ? storedSession(now + 3600) : { tier: "max" }),
    },
  });
}

function readTierOnSession(session) {
  const supabase = clientWith(session);

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("account check hung")), 3000);

    const stop = onAuthSession(supabase, async (current) => {
      const profile = current
        ? (await supabase.from("profiles").select("tier").eq("user_id", current.user.id).single()).data
        : null;

      clearTimeout(timer);
      stop();
      resolve(profile?.tier ?? null);
    });
  });
}

describe("onAuthSession", () => {
  const now = Math.floor(Date.now() / 1000);

  it("reads the profile of a returning user", async () => {
    assert.equal(await readTierOnSession(storedSession(now + 3600)), "max");
  });

  it("reads the profile after refreshing an expired session", async () => {
    assert.equal(await readTierOnSession(storedSession(now - 100)), "max");
  });

  it("reports a signed-out visitor", async () => {
    assert.equal(await readTierOnSession(null), null);
  });

  it("no auth callback in the app is async, because that deadlocks", () => {
    const root = new URL("../src/", import.meta.url);
    const offenders = [];

    for (const file of readdirSync(root, { recursive: true })) {
      if (!/\.tsx?$/.test(file)) continue;

      if (/onAuthStateChange\(\s*async\b/.test(readFileSync(new URL(encodeURI(file), root), "utf8"))) {
        offenders.push(file);
      }
    }

    assert.deepEqual(offenders, []);
  });
});

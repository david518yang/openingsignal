import assert from "node:assert/strict";
import { test } from "node:test";
import {
  analyticsEnabled,
  isPaidGoogleLanding,
  isOrganicGoogleLanding,
  sanitizeEventProperties,
  SESSION_TIMEOUT_MS,
} from "./analytics-core";
import { createSessionTracker } from "./analytics-session";
import { engagementRow } from "./analytics-ingest";

const now = Date.parse("2026-09-27T12:00:00Z");
const id = "11111111-1111-4111-8111-111111111111";

test("sessions survive reload, expire on inactivity, and tolerate blocked storage", () => {
  const map = new Map<string, string>();

  const storage = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
  };

  let next = 0;
  const ids = () => String(++next);
  const first = createSessionTracker(() => storage, ids);
  assert.deepEqual(first.touch(now), { id: "1", isNew: true });
  const reloaded = createSessionTracker(() => storage, ids);
  assert.deepEqual(reloaded.touch(now + 100), { id: "1", isNew: false });
  assert.deepEqual(reloaded.touch(now + 100 + SESSION_TIMEOUT_MS), {
    id: "2",
    isNew: true,
  });
  reloaded.reset();
  assert.equal(reloaded.touch(now + 100 + SESSION_TIMEOUT_MS).isNew, true);

  const blocked = createSessionTracker(() => {
    throw Error("storage denied");
  }, ids);

  const a = blocked.touch(now);
  assert.deepEqual(blocked.touch(now + 10), { id: a.id, isNew: false });
});

test("production gate excludes previews and local testing by default", () => {
  assert.equal(analyticsEnabled("localhost"), false);
  assert.equal(analyticsEnabled("branch.vercel.app", "preview"), false);
  assert.equal(analyticsEnabled("www.openingsignal.com", "production"), true);
  assert.equal(
    analyticsEnabled("www.openingsignal.com", "production", "false"),
    false,
  );
});

test("campaign classification does not relabel Bing or a misleading hostname as Google", () => {
  assert.equal(
    isPaidGoogleLanding({ utm_source: "bing", utm_medium: "cpc" }),
    false,
  );
  assert.equal(
    isOrganicGoogleLanding({ referrer: "https://google.com.evil.example/" }),
    false,
  );
  assert.equal(
    isOrganicGoogleLanding({
      referrer: "https://www.google.co.uk/search?q=test",
    }),
    true,
  );
});

test("analytics redact credentials, contact values, search text and nested objects", () => {
  const result = sanitizeEventProperties({
    page_url: "https://www.openingsignal.com/auth/callback?code=secret#token",
    email: "private@example.com",
    search_term: "private search",
    nested: [{ token: "secret" }, "safe"],
    dwell_ms: Infinity,
    url: "mailto:person@example.com",
  });

  assert.deepEqual(result, {
    page_url: "https://www.openingsignal.com/auth/callback",
    nested: ["safe"],
    url: "",
  });
});

test("ingest preserves retry IDs and uses only server-verified user identity", () => {
  const event = {
    event_name: "Page Viewed",
    event_id: id,
    event_time: new Date(now).toISOString(),
    page_url: "https://www.openingsignal.com/?token=secret",
    properties: { user_id: "forged", distinct_id: "forged" },
  };

  const row = engagementRow(event, "verified", now, () => "unused");
  assert.equal(row?.id, id);
  assert.equal(row?.user_id, "verified");
  assert.equal(row?.properties.user_id, undefined);
  assert.equal(row?.page_url, "https://www.openingsignal.com/");
  assert.equal(engagementRow(event, null, now, () => "unused")?.user_id, null);
});

test("ingest rejects malformed rows and protects the time window", () => {
  for (const event of [
    null,
    3,
    [],
    { event_name: "made up" },
    { event_name: "Lead Viewed", event_id: "bad" },
  ])
    assert.equal(
      engagementRow(event, null, now, () => id),
      null,
    );
  assert.equal(
    engagementRow(
      { event_name: "Lead Viewed", event_time: "2030-01-01" },
      null,
      now,
      () => id,
    )?.event_time,
    new Date(now).toISOString(),
  );
});

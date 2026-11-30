import assert from "node:assert/strict";
import { test, mock } from "node:test";

process.env.NEXT_PUBLIC_MIXPANEL_TOKEN = "isolated-test-token";

const values = new Map();

const storage = {
  getItem: (key) => values.get(key) ?? null,
  setItem: (key, value) => values.set(key, value),
  removeItem: (key) => values.delete(key),
};

globalThis.localStorage = storage;

globalThis.sessionStorage = storage;

globalThis.window = {
  location: new URL("https://www.openingsignal.com/restaurantmap?code=secret"),
  gtag() {},
};

let config;
let neverCallback = false;
let resets = 0;
let properties = {};
const sent = [];

const client = {
  init(_token, options) {
    config = options;
  },
  track(name, props, _options, callback) {
    sent.push(
      config.hooks.before_send_events({
        event: name,
        properties: {
          token: "isolated-test-token",
          distinct_id: "visitor",
          ...props,
        },
      }),
    );

    if (!neverCallback) callback();
  },
  has_opted_out_tracking: () => false,
  get_property: (key) => properties[key],
  identify: (id) => {
    properties.$user_id = id;
  },
  register: (next) => {
    Object.assign(properties, next);
  },
  unregister: (key) => {
    delete properties[key];
  },
  reset: () => {
    resets++;
    properties = {};
  },
  people: { set() {}, set_once() {} },
};

mock.module("mixpanel-browser", { defaultExport: client });

mock.module("@vercel/analytics", { namedExports: { track() {} } });

const { trackEvent, identifyUser, resetMixpanelIdentity } =
  await import("../src/lib/mixpanel.ts");

const { flushQueue, setAnalyticsAuthToken } =
  await import("../src/lib/analytics.ts");

const requests = [];
let status = 503;

globalThis.fetch = async (_url, options) => {
  requests.push({
    token: options.headers.Authorization,
    events: JSON.parse(options.body).events,
  });

  return { status };
};

test("delivery retries with the same IDs, snapshots auth, preserves SDK token, and bounds callback waits", async () => {
  await trackEvent("Page Viewed", { email: "private@example.com" });
  await trackEvent("Session Started");
  assert.equal(sent.filter((e) => e.event === "Session Started").length, 1);
  assert.equal(sent[0].properties.token, "isolated-test-token");
  assert.equal(sent[1].properties.email, undefined);
  assert.equal(
    sent[1].properties.page_url,
    "https://www.openingsignal.com/restaurantmap",
  );
  assert.ok(sent[1].properties.$insert_id);
  await flushQueue();
  status = 200;
  await flushQueue();
  assert.deepEqual(
    requests[0].events.map((e) => e.event_id),
    requests[1].events.map((e) => e.event_id),
  );
  setAnalyticsAuthToken("a-token", "a");
  await trackEvent("Lead Viewed", { restaurant_id: "lead" });
  setAnalyticsAuthToken("b-token", "b");
  await trackEvent("Lead Saved", { restaurant_id: "lead" });
  await flushQueue();
  await flushQueue();
  assert.equal(requests[2].token, "Bearer a-token");
  assert.equal(requests[3].token, "Bearer b-token");
  assert.notEqual(
    requests[2].events[0].session_id,
    requests[3].events[0].session_id,
  );
  resetMixpanelIdentity();
  assert.equal(resets, 0, "initial anonymous state must not reset");
  identifyUser("a");
  resetMixpanelIdentity();
  assert.equal(resets, 1);
  resetMixpanelIdentity();
  assert.equal(resets, 1);
  neverCallback = true;
  const started = Date.now();
  await trackEvent("CTA Clicked");
  assert.ok(
    Date.now() - started < 2000,
    "an absent SDK callback must not hang navigation",
  );
  await flushQueue();
});

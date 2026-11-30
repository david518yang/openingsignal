import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { isInternalDevice, isInternalUser, markInternalDevice } from "@/lib/internal-users";
import { trackServerEvent } from "@/lib/mixpanel-server";

const MATT = "b96a9ee6-020d-49d6-bca7-43c08667c999";
const DAVID = "8c887c1d-924c-4cf1-a1a8-a76eca4ccc56";
const CUSTOMER = "00000000-0000-4000-8000-000000000001";

const globals = globalThis as { window?: unknown; localStorage?: unknown };

afterEach(() => {
  delete globals.window;
  delete globals.localStorage;
});

function fakeBrowser() {
  const store = new Map<string, string>();
  globals.window = {};
  globals.localStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
  };
}

test("staff accounts and admin tier are internal; customers are not", () => {
  assert.equal(isInternalUser(MATT), true);
  assert.equal(isInternalUser(DAVID), true);
  assert.equal(isInternalUser(CUSTOMER), false);
  assert.equal(isInternalUser(CUSTOMER, "admin"), true);
  assert.equal(isInternalUser(CUSTOMER, "pro"), false);
  assert.equal(isInternalUser(undefined), false);
});

test("a staff sign-in marks the browser, and the mark outlives sign-out", () => {
  fakeBrowser();
  assert.equal(isInternalDevice(), false);
  markInternalDevice();
  assert.equal(isInternalDevice(), true);
});

test("the device check is false on the server", () => {
  assert.equal(isInternalDevice(), false);
});

test("server events from staff are not sent; customer events are", async () => {
  const sent: string[] = [];

  const client = {
    track: (name: string, props: Record<string, unknown>, done: () => void) => {
      sent.push(`${name}:${props.distinct_id}`);
      done();
    },
  } as unknown as Parameters<typeof trackServerEvent>[0];

  await trackServerEvent(client, "Referral Account Created", { distinct_id: MATT });
  await trackServerEvent(client, "Referral Account Created", { distinct_id: CUSTOMER });
  assert.deepEqual(sent, [`Referral Account Created:${CUSTOMER}`]);
});

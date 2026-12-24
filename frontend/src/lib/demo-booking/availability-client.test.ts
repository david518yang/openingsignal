import assert from "node:assert/strict";
import test from "node:test";
import { createAvailabilityStore } from "./availability-client";

const FIRST = "2027-01-04T17:00:00.000Z";
const SECOND = "2027-01-04T18:00:00.000Z";

function setup(replies: Response[]) {
  const urls: string[] = [];
  const time = { now: 0 };

  const request: typeof fetch = async (input) => {
    urls.push(String(input));
    const reply = replies.shift();

    if (!reply) throw new Error("Unexpected request");

    return reply;
  };

  return { urls, time, store: createAvailabilityStore(request, () => time.now) };
}

const times = (slots: Date[] | null) => slots?.map((slot) => slot.toISOString());

test("the preload and the modal share one request", async () => {
  const { urls, store } = setup([Response.json({ slots: [FIRST] })]);

  assert.equal(store.recent(), null);
  await Promise.all([store.load(), store.load()]);
  await store.load();

  assert.equal(urls.length, 1);
  assert.deepEqual(times(store.recent()), [FIRST]);
});

test("after a minute the times still show while new ones load, and after ten they do not", async () => {
  const { urls, time, store } = setup([
    Response.json({ slots: [FIRST] }),
    Response.json({ slots: [SECOND] }),
  ]);

  await store.load();
  time.now = 2 * 60_000;
  assert.deepEqual(times(store.recent()), [FIRST]);
  assert.deepEqual(times(await store.load()), [SECOND]);
  assert.equal(urls.length, 2);

  time.now += 11 * 60_000;
  assert.equal(store.recent(), null);
});

test("a forced load skips the cache, for a time that was just taken", async () => {
  const { urls, store } = setup([Response.json({ slots: [FIRST] }), Response.json({ slots: [SECOND] })]);

  await store.load();
  assert.deepEqual(times(await store.load(true)), [SECOND]);
  assert.match(urls[1], /\?at=/);
});

test("a failed preload is tried again", async () => {
  const { store } = setup([Response.json({}, { status: 503 }), Response.json({ slots: [FIRST] })]);

  await assert.rejects(store.load());
  assert.deepEqual(times(await store.load()), [FIRST]);
});

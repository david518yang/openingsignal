import assert from "node:assert/strict";
import { test } from "node:test";
import { collectPinPages } from "./pin-pagination";

test("retains first and last IDs across full, capped and changing-size pages", async () => {
  const expected = Array.from({ length: 2001 }, (_, n) => ({ id: String(n).padStart(6, "0") }));
  const caps = [1000, 7, 993, 1];
  const cursors: (string | null)[] = [];
  const actual = await collectPinPages(async (afterId, limit) => {
    assert.equal(limit, 1000);
    cursors.push(afterId);
    return expected.filter(row => afterId === null || row.id > afterId).slice(0, caps.shift() ?? limit);
  });
  assert.deepEqual(actual, expected);
  assert.deepEqual(cursors, [null, "000999", "001006", "001999", "002000"]);
});

test("an empty table completes after its first page", async () => {
  let requests = 0;
  assert.deepEqual(await collectPinPages(async (cursor, limit) => {
    requests++;
    assert.equal(cursor, null);
    assert.equal(limit, 1000);
    return [];
  }), []);
  assert.equal(requests, 1);
});

test("a non-advancing page fails instead of looping or replacing the cache with duplicates", async () => {
  await assert.rejects(collectPinPages(async () => [{ id: "000001" }]), /must advance/);
});

test("a failed later page rejects the entire refresh, never returning its partial rows", async () => {
  await assert.rejects(collectPinPages(async cursor => {
    if (cursor !== null) throw new Error("statement timeout");
    return [{ id: "000001" }];
  }), /statement timeout/);
});

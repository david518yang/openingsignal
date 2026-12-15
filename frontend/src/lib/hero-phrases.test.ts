import assert from "node:assert/strict";
import { test } from "node:test";
import { heroPhraseOrder, RESTAURANT_PHRASES, RETAIL_PHRASES } from "./hero-phrases";

const isRetail = (phrase: string) => (RETAIL_PHRASES as readonly string[]).includes(phrase);

function seeded(seed: number): () => number {
  let state = seed;

  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;

    return state / 2147483648;
  };
}

test("every phrase shows once, 6 restaurant and 4 retail", () => {
  for (const random of [null, seeded(1), seeded(42), seeded(7)]) {
    const order = heroPhraseOrder(random);

    assert.equal(order.length, 10);
    assert.deepEqual([...order].sort(), [...RESTAURANT_PHRASES, ...RETAIL_PHRASES].sort());
    assert.equal(order.filter(isRetail).length, 4);
  }
});

test("two retail phrases never show back to back, even across the wrap", () => {
  for (let seed = 1; seed <= 50; seed += 1) {
    const order = heroPhraseOrder(seeded(seed));

    order.forEach((phrase, index) => {
      const next = order[(index + 1) % order.length];

      assert.ok(!(isRetail(phrase) && isRetail(next)), `${phrase} then ${next}`);
    });
  }
});

test("the widest phrase always paints first", () => {
  const widest = [...RESTAURANT_PHRASES, ...RETAIL_PHRASES].reduce((a, b) => (b.length > a.length ? b : a));

  assert.equal(heroPhraseOrder(null)[0], widest);
  assert.equal(heroPhraseOrder(seeded(9))[0], widest);
});

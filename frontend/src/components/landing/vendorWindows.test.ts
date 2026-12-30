import assert from "node:assert/strict";
import { test } from "node:test";

import { INDUSTRIES } from "../../lib/industries";
import { STORY_STEPS } from "./story/storySteps";
import { VENDOR_WINDOWS, WEEKS_PER_MONTH } from "./vendorWindows";

function weeks(count: string, unit: string) {
  return Math.round(Number(count) * (unit === "months" ? WEEKS_PER_MONTH : 1));
}

test("every industry has a vendor window with the same timing copy", () => {
  assert.deepEqual(
    VENDOR_WINDOWS.map((row) => `${row.slug}: ${row.timing}`).sort(),
    INDUSTRIES.map((industry) => `${industry.slug}: ${industry.window.timing}`).sort(),
  );
});

test("the drawn bars match the timing copy", () => {
  for (const row of VENDOR_WINDOWS) {
    const range = /^(\d+)-(\d+) (weeks|months) (before|after) opening$/.exec(row.timing);

    if (range) {
      const [, low, high, unit, side] = range;
      const near = weeks(low, unit);
      const far = weeks(high, unit);
      const expected = side === "before" ? [-far, -near] : [near, far];

      assert.deepEqual([row.startWeek, row.endWeek], expected, row.slug);
    } else {
      const open = /^Pre-opening to (\d+) (weeks|months) after$/.exec(row.timing);

      assert.ok(open, `unreadable timing for ${row.slug}: ${row.timing}`);
      assert.ok(row.startWeek < 0, row.slug);
      assert.equal(row.endWeek, weeks(open[1], open[2]), row.slug);
    }
  }
});

test("five of the seven windows close before opening day, as the heading says", () => {
  assert.equal(VENDOR_WINDOWS.length, 7);
  assert.equal(VENDOR_WINDOWS.filter((row) => row.endWeek < 0).length, 5);
});

test("story steps count down to opening day, and the call lands inside the point-of-sale window", () => {
  const days = STORY_STEPS.map((step) => step.daysOut);
  const call = STORY_STEPS.find((step) => step.id === "call");
  const pos = VENDOR_WINDOWS.find((row) => row.slug === "point-of-sale");

  assert.deepEqual(days, [...days].sort((a, b) => b - a));
  assert.equal(days.at(-1), 0);
  assert.ok(call && pos);
  assert.ok(-call.daysOut / 7 >= pos.startWeek && -call.daysOut / 7 <= pos.endWeek);
});

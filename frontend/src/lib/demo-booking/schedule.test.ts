import assert from "node:assert/strict";
import test from "node:test";
import { shortMeetUrl } from "./meet-url";
import { bookingWeekdays, dayKey, daySlots, formatTimeRange, openSlots, scheduledSlots } from "./schedule";
import { parseDemoTimeZone, resolveDemoTimeZone, zoneAbbreviation } from "./time-zones";

const PACIFIC = "America/Los_Angeles";
const sundayNight = new Date("2027-01-04T04:00:00Z");

test("a full day runs 9 to 5 Pacific in 30 minute slots, weekdays only", () => {
  const slots = scheduledSlots(sundayNight);

  assert.equal(slots.length, 4 * 5 * 16);
  assert.equal(slots[0].toISOString(), "2027-01-04T17:00:00.000Z");
  assert.equal(slots[15].toISOString(), "2027-01-05T00:30:00.000Z");
});

test("a weekend visit starts on the next Monday", () => {
  assert.equal(bookingWeekdays(new Date("2027-01-02T20:00:00Z"), PACIFIC)[0], "2027-01-04");
  assert.equal(bookingWeekdays(new Date("2027-01-03T20:00:00Z"), PACIFIC)[0], "2027-01-04");
});

test("slots stay at 9 AM Pacific across the spring clock change", () => {
  const starts = scheduledSlots(new Date("2027-03-08T08:00:00Z")).map((slot) => slot.toISOString());

  assert.ok(starts.includes("2027-03-12T17:00:00.000Z"));
  assert.ok(starts.includes("2027-03-15T16:00:00.000Z"));
  assert.ok(!starts.includes("2027-03-12T16:00:00.000Z"));
});

test("a slot needs two hours of notice", () => {
  const [first] = scheduledSlots(new Date("2027-01-04T18:10:00Z"));

  assert.equal(first.toISOString(), "2027-01-04T20:30:00.000Z");
});

test("Christmas Day and New Year's Day are closed, the days beside them are open", () => {
  const days = new Set(
    scheduledSlots(new Date("2026-12-21T08:00:00Z")).map((slot) => dayKey(slot, PACIFIC)),
  );

  assert.ok(days.has("2026-12-24"));
  assert.ok(!days.has("2026-12-25"));
  assert.ok(days.has("2026-12-28"));
  assert.ok(!days.has("2027-01-01"));
  assert.ok(days.has("2027-01-04"));
});

test("a busy block removes every slot it touches, not the ones beside it", () => {
  const busy = [{ start: new Date("2027-01-04T18:15:00Z"), end: new Date("2027-01-04T19:00:00Z") }];
  const starts = openSlots(sundayNight, busy).map((slot) => slot.toISOString());

  assert.ok(starts.includes("2027-01-04T17:30:00.000Z"));
  assert.ok(!starts.includes("2027-01-04T18:00:00.000Z"));
  assert.ok(!starts.includes("2027-01-04T18:30:00.000Z"));
  assert.ok(starts.includes("2027-01-04T19:00:00.000Z"));
});

test("time zone: saved choice, then the browser clock, then Pacific", () => {
  assert.equal(resolveDemoTimeZone("a=1; os_time_zone=America/Chicago", "America/New_York"), "America/Chicago");
  assert.equal(resolveDemoTimeZone("", "America/New_York"), "America/New_York");
  assert.equal(resolveDemoTimeZone("os_time_zone=Mars/Base", "Europe/Paris"), PACIFIC);
  assert.equal(parseDemoTimeZone("Europe/Paris"), null);
  assert.equal(zoneAbbreviation(PACIFIC, sundayNight), "PST");
});

test("a range names AM or PM once unless it crosses noon", () => {
  const range = (start: string, end: string) => formatTimeRange(new Date(start), new Date(end), PACIFIC);

  assert.equal(range("2027-01-04T21:30:00Z", "2027-01-04T22:00:00Z"), "1:30 – 2:00 PM");
  assert.equal(range("2027-01-04T19:30:00Z", "2027-01-04T20:00:00Z"), "11:30 AM – 12:00 PM");
});

test("the Meet link text shows the host and the first five characters", () => {
  assert.equal(shortMeetUrl("https://meet.google.com/abc-defg-hij"), "meet.google.com/abc-d...");
});

test("a day lists every half hour from 9:00 to 4:30, open or not", () => {
  const times = daySlots("2027-01-04").map((slot) => slot.toISOString().slice(11, 16));

  assert.equal(times.length, 16);
  assert.deepEqual(times.slice(0, 4), ["17:00", "17:30", "18:00", "18:30"]);
  assert.equal(times[15], "00:30");
});

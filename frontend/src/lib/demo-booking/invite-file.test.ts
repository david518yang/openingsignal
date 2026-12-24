import assert from "node:assert/strict";
import test from "node:test";
import { buildInviteFile } from "./invite-file";

const invite = {
  uid: "e1@google.com",
  title: "OpeningSignal demo: Dana and Matt",
  description: "Join with Google Meet: https://meet.google.com/abc-defg-hij",
  start: new Date("2027-01-04T18:00:00Z"),
  end: new Date("2027-01-04T18:30:00Z"),
  location: "https://meet.google.com/abc-defg-hij",
  host: { name: "Matt Martel", email: "matt@openingsignal.com" },
  guest: { name: "Dana Reyes", email: "dana@example.com" },
};

const unfold = (file: string) => file.replaceAll("\r\n ", "").split("\r\n");

test("the invitation asks the guest for a reply on Google's own event", () => {
  const lines = unfold(buildInviteFile(invite));

  assert.ok(lines.includes("METHOD:REQUEST"));
  assert.ok(lines.includes("UID:e1@google.com"));
  assert.ok(lines.includes("DTSTART:20270104T180000Z"));
  assert.ok(lines.includes("DTEND:20270104T183000Z"));
  assert.ok(lines.includes('ORGANIZER;CN="Matt Martel":mailto:matt@openingsignal.com'));
  assert.ok(lines.some((line) => /^ATTENDEE;.*RSVP=TRUE.*:mailto:dana@example\.com$/.test(line)));
});

test("a visitor's name cannot add lines or fields to the invitation", () => {
  const name = 'Dana"\r\nATTENDEE:mailto:x@example.com';

  const lines = unfold(
    buildInviteFile({ ...invite, title: `Demo: ${name}`, guest: { ...invite.guest, name } }),
  );

  assert.equal(lines.filter((line) => line.startsWith("ATTENDEE")).length, 1);
});

test("long lines are folded at 75 bytes, without splitting a character", () => {
  const file = buildInviteFile({ ...invite, title: "é".repeat(120) });

  assert.ok(file.split("\r\n").every((line) => Buffer.byteLength(line) <= 75));
  assert.ok(unfold(file).includes(`SUMMARY:${"é".repeat(120)}`));
});

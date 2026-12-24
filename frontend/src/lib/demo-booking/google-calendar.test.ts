import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { bookDemo } from "./book-demo";
import { openRefreshToken, sealRefreshToken } from "./calendar-token";
import { createGoogleCalendar, eventUrlFor, slotEventId } from "./google-calendar";
import { acceptInviteUrl, openInvite } from "./invite-link";

const now = new Date("2027-01-04T04:00:00Z");
const start = new Date("2027-01-04T18:00:00Z");

const booking = {
  start: start.toISOString(),
  timeZone: "America/New_York" as const,
  name: "Dana Reyes",
  email: "dana@example.com",
  territory: "Austin",
  from: "/pricing",
  website: "",
};

type Reply = { status?: number; body: object };

type Call = { url: string; method: string; body: string };

/** Google, answering from a script. Token requests always succeed. */
function fakeGoogle(replies: Reply[]) {
  const calls: Call[] = [];
  const queue = [...replies];

  const request: typeof fetch = async (input, init) => {
    const url = String(input);

    if (url.includes("oauth2")) return Response.json({ access_token: "token" });

    calls.push({ url, method: init?.method ?? "GET", body: String(init?.body ?? "") });
    const reply = queue.shift();

    if (!reply) throw new Error(`Unexpected request: ${url}`);

    return Response.json(reply.body, { status: reply.status ?? 200 });
  };

  const credentials = { clientId: "id", clientSecret: "secret", refreshToken: "refresh", calendarId: "primary" };

  return { calls, calendar: createGoogleCalendar(credentials, request, async () => {}) };
}

const free: Reply = { body: { calendars: { primary: { busy: [] } } } };

test("a booking adds the guest without a Google email, asks for a Meet room and waits for its link", async () => {
  const { calls, calendar } = fakeGoogle([
    free,
    { body: { id: "e1", iCalUID: "e1@google.com" } },
    { body: { id: "e1", hangoutLink: "https://meet.google.com/abc" } },
  ]);

  const outcome = await bookDemo(calendar, booking, now);

  assert.equal(outcome.status, "booked");
  assert.equal(outcome.status === "booked" && outcome.event.meetUrl, "https://meet.google.com/abc");
  assert.match(calls[1].url, /conferenceDataVersion=1&sendUpdates=none$/);
  assert.match(calls[1].body, /"email":"dana@example.com"/);
  assert.match(calls[1].body, /hangoutsMeet/);
});

test("a time that became busy is refused before any event is made", async () => {
  const { calls, calendar } = fakeGoogle([
    { body: { calendars: { primary: { busy: [{ start: booking.start, end: "2027-01-04T18:30:00Z" }] } } } },
  ]);

  assert.deepEqual(await bookDemo(calendar, booking, now), { status: "slot_taken" });
  assert.equal(calls.length, 1);
});

test("a time outside Matt's hours is refused", async () => {
  const { calendar } = fakeGoogle([free]);
  const outcome = await bookDemo(calendar, { ...booking, start: "2027-01-04T12:00:00.000Z" }, now);

  assert.deepEqual(outcome, { status: "slot_taken" });
});

test("two people who submit together cannot both get the slot", async () => {
  const { calendar } = fakeGoogle([
    free,
    { status: 409, body: {} },
    { body: { id: "e1", status: "confirmed", start: { dateTime: "2027-01-04T10:00:00-08:00" } } },
  ]);

  assert.deepEqual(await bookDemo(calendar, booking, now), { status: "slot_taken" });
});

test("a canceled demo frees its slot for a new booking", async () => {
  const { calls, calendar } = fakeGoogle([
    free,
    { status: 409, body: {} },
    { body: { id: "e1", status: "cancelled", start: { dateTime: "2027-01-04T10:00:00-08:00" } } },
    { body: { id: "e2", hangoutLink: "https://meet.google.com/new" } },
  ]);

  assert.equal((await bookDemo(calendar, booking, now)).status, "booked");
  assert.ok(calls[3].body.includes(slotEventId(start, 1)));
});

test("an unreadable calendar is an error, never free time", async () => {
  const { calendar } = fakeGoogle([
    { body: { calendars: { primary: { busy: [], errors: [{ reason: "notFound" }] } } } },
  ]);

  await assert.rejects(bookDemo(calendar, booking, now), /unreadable: notFound/);
});

test("event IDs use only characters Google accepts", () => {
  assert.match(slotEventId(start, 0), /^[0-9a-v]{5,1024}$/);
});

test("the sealed refresh token opens only with the same client secret", () => {
  const secret = createHash("sha256").update("fixture").digest("hex");
  const sealed = sealRefreshToken("refresh-value", secret);

  assert.ok(!sealed.includes("refresh-value"));
  assert.equal(openRefreshToken(sealed, secret), "refresh-value");
  assert.throws(() => openRefreshToken(sealed, "another"));
});

test("accepting sets only that guest to Yes and keeps the rest of the list", async () => {
  const matt = { email: "matt@example.com", organizer: true, responseStatus: "accepted" };
  const other = { email: "lee@example.com", responseStatus: "declined" };
  const dana = { email: "Dana@example.com", displayName: "Dana Reyes", responseStatus: "needsAction" };

  const { calls, calendar } = fakeGoogle([
    { body: { id: "e1", status: "confirmed", attendees: [matt, other, dana] } },
    { body: { id: "e1" } },
  ]);

  await calendar.accept("e1", "dana@example.com");

  assert.equal(calls[1].method, "PATCH");
  assert.match(calls[1].url, /\/events\/e1\?.*sendUpdates=none$/);
  assert.deepEqual(JSON.parse(calls[1].body), {
    attendees: [matt, other, { ...dana, responseStatus: "accepted" }],
  });
});

test("accepting changes nothing on a canceled demo or for someone who is not a guest", async () => {
  const attendees = [{ email: "dana@example.com", responseStatus: "needsAction" }];
  const canceled = fakeGoogle([{ body: { id: "e1", status: "cancelled", attendees } }]);
  const stranger = fakeGoogle([{ body: { id: "e1", status: "confirmed", attendees } }]);

  await canceled.calendar.accept("e1", "dana@example.com");
  await stranger.calendar.accept("e1", "someone@example.com");

  assert.equal(canceled.calls.length, 1);
  assert.equal(stranger.calls.length, 1);
});

test("an accept link opens only with our secret and when unchanged", () => {
  const invite = { eventId: "e1", email: "dana@example.com" };
  const url = new URL(acceptInviteUrl("https://www.openingsignal.com", invite, "secret"));
  const sealed = url.searchParams.get("invite") ?? "";

  assert.equal(url.pathname, "/api/demo/accept");
  assert.doesNotMatch(url.toString(), /dana/);
  assert.deepEqual(openInvite(sealed, "secret"), invite);
  assert.equal(openInvite(sealed, "other"), null);
  assert.equal(openInvite("junk", "secret"), null);
});

test("the event link opens in the invited account, whichever one is the browser default", () => {
  const chooser = new URL(eventUrlFor("e1", "dana@example.com"));
  const event = new URL(chooser.searchParams.get("continue") ?? "");
  const eid = event.searchParams.get("eid") ?? "";

  assert.equal(chooser.host, "accounts.google.com");
  assert.equal(chooser.searchParams.get("Email"), "dana@example.com");
  assert.equal(event.searchParams.get("authuser"), "dana@example.com");
  assert.equal(Buffer.from(eid, "base64").toString(), "e1 dana@example.com");
  assert.doesNotMatch(eid, /=/);
});

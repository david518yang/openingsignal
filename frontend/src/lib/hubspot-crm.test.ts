import assert from "node:assert/strict";
import test from "node:test";
import { createHubSpotCrm } from "./hubspot-crm";

type Reply = { status?: number; body: object };

type Call = { url: string; method: string; body: string };

/** HubSpot, answering from a script. */
function fakeHubSpot(replies: Reply[]) {
  const calls: Call[] = [];
  const queue = [...replies];

  const request: typeof fetch = async (input, init) => {
    calls.push({ url: String(input), method: init?.method ?? "GET", body: String(init?.body ?? "") });
    const reply = queue.shift();

    if (!reply) throw new Error(`Unexpected request: ${String(input)}`);

    return Response.json(reply.body, { status: reply.status ?? 200 });
  };

  return { calls, hubspot: createHubSpotCrm("token", request) };
}

const dana = { email: "dana@example.com", name: "Dana Lee Reyes" };
const missing: Reply = { status: 404, body: {} };

test("a new person becomes a lead", async () => {
  const { calls, hubspot } = fakeHubSpot([missing, { status: 201, body: { id: "7" } }]);

  assert.equal(await hubspot.saveContact(dana), "7");
  assert.deepEqual(JSON.parse(calls[1].body), {
    properties: {
      firstname: "Dana Lee",
      lastname: "Reyes",
      email: "dana@example.com",
      lifecyclestage: "lead",
    },
  });
});

test("a known contact keeps its name and lifecycle stage; only blanks are filled", async () => {
  const { calls, hubspot } = fakeHubSpot([
    { body: { id: "7", properties: { firstname: "Daniela", lastname: null } } },
    { body: { id: "7" } },
  ]);

  assert.equal(await hubspot.saveContact(dana), "7");
  assert.equal(calls[1].method, "PATCH");
  assert.deepEqual(JSON.parse(calls[1].body), { properties: { lastname: "Reyes" } });
});

test("a complete contact is not written at all", async () => {
  const { calls, hubspot } = fakeHubSpot([
    { body: { id: "7", properties: { firstname: "Dana", lastname: "Reyes" } } },
  ]);

  assert.equal(await hubspot.saveContact(dana), "7");
  assert.equal(calls.length, 1);
});

test("two events for one new person end on the same contact", async () => {
  const { hubspot } = fakeHubSpot([
    missing,
    { status: 409, body: {} },
    { body: { id: "7", properties: { firstname: "Dana", lastname: "Reyes" } } },
  ]);

  assert.equal(await hubspot.saveContact(dana), "7");
});

test("a refused write is an error that names the status", async () => {
  const { hubspot } = fakeHubSpot([missing, { status: 403, body: { message: "scopes" } }]);

  await assert.rejects(hubspot.saveContact(dana), /contact create failed \(403\).*scopes/);
});

test("a demo is logged as a scheduled meeting on the contact, with visitor text escaped", async () => {
  const { calls, hubspot } = fakeHubSpot([{ status: 201, body: { id: "m1" } }]);

  await hubspot.logMeeting({
    contactId: "7",
    title: "OpeningSignal demo: Dana and Matt",
    notes: "Sales territory: <b>Austin</b>\nBooked from: /pricing",
    start: new Date("2027-01-04T18:00:00Z"),
    end: new Date("2027-01-04T18:30:00Z"),
    location: null,
  });

  const body = JSON.parse(calls[0].body);

  assert.equal(body.properties.hs_meeting_outcome, "SCHEDULED");
  assert.equal(body.properties.hs_timestamp, "2027-01-04T18:00:00.000Z");
  assert.equal(
    body.properties.hs_meeting_body,
    "Sales territory: &lt;b&gt;Austin&lt;/b&gt;<br>Booked from: /pricing",
  );
  assert.equal(body.associations[0].to.id, "7");
});

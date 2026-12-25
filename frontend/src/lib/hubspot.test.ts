import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { syncSalesLead } from "./hubspot";

const saved = { url: process.env.CRM_BACKEND_URL, secret: process.env.SALES_LEADS_SECRET };

function restore(name: string, value: string | undefined) {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}

beforeEach(() => {
  process.env.CRM_BACKEND_URL = "https://api.example.test";
  process.env.SALES_LEADS_SECRET = "site-secret";
});

afterEach(() => {
  restore("CRM_BACKEND_URL", saved.url);
  restore("SALES_LEADS_SECRET", saved.secret);
});

function backend(reply: () => Response) {
  const sent: Request[] = [];

  const request: typeof fetch = async (input, init) => {
    sent.push(new Request(input, init));

    return reply();
  };

  return { request, sent };
}

test("a demo goes to the backend with the secret and the meeting", async () => {
  const { request, sent } = backend(() => Response.json({ contact_id: "7", meeting_id: "9" }));

  const result = await syncSalesLead(
    {
      email: " Ada@B.com ",
      name: "Ada Lovelace",
      meeting: {
        title: "Demo",
        notes: "Reno",
        start: new Date("2027-01-16T00:30:00Z"),
        end: new Date("2027-01-16T01:00:00Z"),
        location: null,
      },
    },
    request,
  );

  assert.deepEqual(result, { status: "synced", contactId: "7" });
  assert.equal(sent[0].url, "https://api.example.test/api/sales/leads");
  assert.equal(sent[0].headers.get("authorization"), "Bearer site-secret");
  assert.deepEqual(await sent[0].json(), {
    email: "ada@b.com",
    name: "Ada Lovelace",
    meeting: {
      title: "Demo",
      notes: "Reno",
      start: "2027-01-16T00:30:00.000Z",
      end: "2027-01-16T01:00:00.000Z",
      location: null,
    },
  });
});

test("a backend error is reported, not thrown", async () => {
  const { request } = backend(() => Response.json({ detail: "HubSpot is down" }, { status: 502 }));

  assert.deepEqual(await syncSalesLead({ email: "a@b.com" }, request), {
    status: "failed",
    reason: 'Backend 502: {"detail":"HubSpot is down"}',
  });
});

test("nothing is sent without an email or a secret", async () => {
  const { request, sent } = backend(() => Response.json({}));

  assert.equal((await syncSalesLead({ email: null }, request)).status, "skipped");
  delete process.env.SALES_LEADS_SECRET;
  assert.equal((await syncSalesLead({ email: "a@b.com" }, request)).status, "skipped");
  assert.equal(sent.length, 0);
});

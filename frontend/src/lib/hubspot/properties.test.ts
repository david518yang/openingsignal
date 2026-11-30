import assert from "node:assert/strict";
import test from "node:test";
import { ensureHubSpotContactFields } from "./properties";

test("custom fields are created only when populated and missing", async () => {
  const calls: { path: string; init: RequestInit }[] = [];
  await ensureHubSpotContactFields(async (path, init) => {
    calls.push({ path, init });

    return Response.json(init.method === "GET" ? { results: [{ name: "openingsignal_emails", type: "string" }] } : {});
  }, [{ openingsignal_emails: "hello@example.com" }, { openingsignal_instagram_accounts: "https://www.instagram.com/cafe/" }]);
  assert.equal(calls.length, 2);
  assert.deepEqual(JSON.parse(String(calls[1].init.body)), {
    name: "openingsignal_instagram_accounts", label: "OpeningSignal Instagram accounts",
    groupName: "contactinformation", type: "string", fieldType: "textarea",
  });
});

test("missing schema permissions fail explicitly", async () => {
  await assert.rejects(ensureHubSpotContactFields(async () => new Response(null, { status: 403 }), [{
    openingsignal_emails: "hello@example.com",
  }]), { code: "hubspot_properties" });
});

test("incompatible existing fields are rejected", async () => {
  await assert.rejects(ensureHubSpotContactFields(async () => Response.json({ results: [
    { name: "openingsignal_emails", type: "number" },
  ] }), [{ openingsignal_emails: "hello@example.com" }]), { code: "hubspot_properties" });
});

test("a concurrent property creation is read back and verified", async () => {
  let count = 0;
  await ensureHubSpotContactFields(async () => {
    count++;

    return count === 1 ? Response.json({ results: [] }) : count === 2 ? new Response(null, { status: 409 }) : Response.json({ type: "string" });
  }, [{ openingsignal_emails: "hello@example.com" }]);
  assert.equal(count, 3);
});

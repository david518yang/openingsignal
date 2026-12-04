import assert from "node:assert/strict";
import test from "node:test";
import {
  crmBackendOrigin,
  rewriteUpstreamCookie,
  salesforceBackendPath,
  shouldTrustCrmBackendStatus,
} from "./backend";

test("CRM backend origin requires https or localhost", () => {
  assert.equal(crmBackendOrigin({}), null);
  assert.equal(
    crmBackendOrigin({ CRM_BACKEND_URL: "https://api.example.test/crm" }),
    "https://api.example.test",
  );
  assert.equal(
    crmBackendOrigin({ OPENINGSIGNAL_BACKEND_URL: "http://localhost:8080" }),
    "http://localhost:8080",
  );
  assert.equal(
    crmBackendOrigin({ CRM_BACKEND_URL: "http://evil.example" }),
    null,
  );
});

test("Salesforce routes proxy to FastAPI and legacy export uses shared CRM export", () => {
  assert.equal(
    salesforceBackendPath("connect"),
    "/api/integrations/salesforce/connect",
  );
  assert.equal(
    salesforceBackendPath("callback"),
    "/api/integrations/salesforce/callback",
  );
  assert.equal(
    salesforceBackendPath("status"),
    "/api/integrations/salesforce/status",
  );
  assert.equal(
    salesforceBackendPath("disconnect"),
    "/api/integrations/salesforce/disconnect",
  );
  assert.equal(salesforceBackendPath("export"), "/api/integrations/crm/export");
});

test("BE 4xx other than 404 is trusted; 404 and 5xx fall back to the FE adapter", () => {
  assert.equal(shouldTrustCrmBackendStatus(200), true);
  assert.equal(shouldTrustCrmBackendStatus(409), true);
  assert.equal(shouldTrustCrmBackendStatus(403), true);
  assert.equal(shouldTrustCrmBackendStatus(404), false);
  assert.equal(shouldTrustCrmBackendStatus(503), false);
});

test("upstream Set-Cookie Domain is stripped so the PKCE cookie stays on Vercel", () => {
  assert.equal(
    rewriteUpstreamCookie(
      "os_hubspot_oauth=abc; Domain=api.example.test; Path=/; HttpOnly; SameSite=Lax",
    ),
    "os_hubspot_oauth=abc; Path=/; HttpOnly; SameSite=Lax",
  );
});

test("Twenty connect proxies to FastAPI and passes its 4xx errors through", async () => {
  const { handleTwenty } = await import("./twenty");

  const saved = {
    url: process.env.CRM_BACKEND_URL,
    legacy: process.env.OPENINGSIGNAL_BACKEND_URL,
    fetch: globalThis.fetch,
  };

  const calls: string[] = [];

  try {
    delete process.env.CRM_BACKEND_URL;
    delete process.env.OPENINGSIGNAL_BACKEND_URL;

    const offline = await handleTwenty(
      "connect",
      new Request("https://app.example.test/api/integrations/twenty/connect", {
        method: "POST",
        body: "{}",
      }),
    );

    assert.equal(offline.status, 503);
    assert.equal((await offline.json()).code, "twenty_unavailable");

    process.env.CRM_BACKEND_URL = "https://api.example.test";
    globalThis.fetch = async (input) => {
      calls.push(String(input));

      return Response.json(
        {
          ok: false,
          error: "Twenty rejected the API key.",
          error_code: "twenty_key_rejected",
          code: "twenty_key_rejected",
        },
        { status: 400 },
      );
    };

    const rejected = await handleTwenty(
      "connect",
      new Request("https://app.example.test/api/integrations/twenty/connect?x=1", {
        method: "POST",
        body: JSON.stringify({ baseUrl: "https://acme.twenty.com", apiKey: "k" }),
      }),
    );

    assert.equal(rejected.status, 400);
    assert.equal((await rejected.json()).code, "twenty_key_rejected");
    assert.deepEqual(calls, ["https://api.example.test/api/integrations/twenty/connect"]);
  } finally {
    if (saved.url === undefined) delete process.env.CRM_BACKEND_URL;
    else process.env.CRM_BACKEND_URL = saved.url;

    if (saved.legacy !== undefined)
      process.env.OPENINGSIGNAL_BACKEND_URL = saved.legacy;
    globalThis.fetch = saved.fetch;
  }
});

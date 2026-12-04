import assert from "node:assert/strict";
import { test } from "node:test";
import { omitSalesforceTelemetry } from "@/lib/salesforce-telemetry";

test("OAuth callback errors are dropped including query code and binding cookie", () => {
  for (const path of [
    "/api/integrations/salesforce/callback",
    "/integrations/salesforce/callback",
    "/api/integrations/hubspot/callback",
    "/integrations/hubspot/callback",
    "/api/integrations/twenty/callback",
    "/integrations/twenty/callback",
  ]) {
    assert.equal(omitSalesforceTelemetry({request: {url: `https://api.openingsignal.com${path}?code=secret`, headers: {cookie: "binding=secret"}}}), null);
  }
});

test("token exchange spans and authorization breadcrumbs are dropped", () => {
  assert.equal(omitSalesforceTelemetry({spans: [{data: {"http.url": "https://login.salesforce.com/services/oauth2/token", body: "refresh_token=secret"}}]}), null);
  assert.equal(omitSalesforceTelemetry({data: {to: "https://login.salesforce.com/services/oauth2/authorize?state=secret"}}), null);
});

test("unrelated telemetry retains its existing behavior", () => {
  const event = {request: {url: "https://www.openingsignal.com/api/restaurants"}};
  assert.equal(omitSalesforceTelemetry(event), event);
});

test("circular events do not overflow the stack", () => {
  const event: Record<string, unknown> = {request: {url: "https://www.openingsignal.com/api/users/init-profile"}};
  const scope: Record<string, unknown> = {event};
  event.sdkProcessingMetadata = {scope};
  event.contexts = {self: event, list: [event]};
  assert.equal(omitSalesforceTelemetry(event), event);
});

test("circular events that mention OAuth are still dropped", () => {
  const event: Record<string, unknown> = {contexts: {}};
  (event.contexts as Record<string, unknown>).loop = event;
  event.breadcrumbs = [{data: {url: "https://api.hubapi.com/oauth/v1/token"}}];
  assert.equal(omitSalesforceTelemetry(event), null);
});

test("a value seen twice without a cycle is still checked", () => {
  const shared = {url: "https://login.salesforce.com/services/oauth2/token"};
  assert.equal(omitSalesforceTelemetry({a: shared, b: shared}), null);
});

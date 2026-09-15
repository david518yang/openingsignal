import assert from "node:assert/strict";
import { test } from "node:test";
import { omitSalesforceTelemetry } from "@/lib/salesforce-telemetry";

test("OAuth callback errors are dropped including query code and binding cookie", () => {
  for (const path of [
    "/api/integrations/salesforce/callback",
    "/integrations/salesforce/callback",
    "/api/integrations/hubspot/callback",
    "/integrations/hubspot/callback",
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

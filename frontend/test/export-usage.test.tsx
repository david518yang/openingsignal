import assert from "node:assert/strict";
import { test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ExportUsageMeter, ExportUsageRing } from "../src/components/integrations/ExportUsage";
import { exportUsage } from "../src/lib/csv-export-usage";

const quota = (limit: number | null, used: number) => ({
  limit,
  used,
  remaining: limit === null ? null : Math.max(limit - used, 0),
  resets_at: "2027-01-01T00:00:00+00:00",
});

test("the meter warns when saved leads do not fit what is left", () => {
  const html = renderToStaticMarkup(<ExportUsageMeter usage={exportUsage(quota(250, 210), 55)} />);

  assert.match(html, /210 of 250 exported/);
  assert.match(html, /Up to 15 saved leads do not fit/);
});

test("a spent cap says no exports are left", () => {
  const html = renderToStaticMarkup(<ExportUsageMeter usage={exportUsage(quota(100, 100), 8)} />);

  assert.match(html, /No exports left this month\. Resets Jan 1\./);
});

test("no cap shows no warning and no left count", () => {
  const html = renderToStaticMarkup(<ExportUsageMeter usage={exportUsage(quota(null, 412), 64)} />);

  assert.match(html, /No monthly cap/);
  assert.doesNotMatch(html, /do not fit|left/i);
});

test("the small ring has no centre text", () => {
  const html = renderToStaticMarkup(<ExportUsageRing usage={exportUsage(quota(100, 12), 30)} />);

  assert.doesNotMatch(html, /88/);
});

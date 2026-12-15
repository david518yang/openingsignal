import assert from "node:assert/strict";
import { test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ExportUsageRing } from "../src/components/integrations/ExportUsage";
import { exportUsage } from "../src/lib/csv-export-usage";

const quota = (limit: number | null, used: number) => ({
  limit,
  used,
  remaining: limit === null ? null : Math.max(limit - used, 0),
  resets_at: "2027-01-01T00:00:00+00:00",
});

const arcs = (html: string) => (html.match(/<circle/g) ?? []).length;

test("a spent cap draws one full arc in red and no saved arc", () => {
  const html = renderToStaticMarkup(<ExportUsageRing usage={exportUsage(quota(100, 100), 8)} />);

  assert.equal(arcs(html), 2);
  assert.match(html, /#c2410c/);
});

test("exported and saved leads each get an arc", () => {
  const html = renderToStaticMarkup(<ExportUsageRing usage={exportUsage(quota(100, 12), 30)} />);

  assert.equal(arcs(html), 3);
  assert.match(html, /#2f8f58/);
});

test("nothing exported and nothing saved draws only the track", () => {
  assert.equal(arcs(renderToStaticMarkup(<ExportUsageRing usage={exportUsage(quota(100, 0), 0)} />)), 1);
});

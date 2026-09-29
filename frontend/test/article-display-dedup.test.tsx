import React from "react";
import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { buildEvidenceFeed, EvidenceFeed } from "../src/components/detail-panel/EvidenceFeed";
import { RestaurantTimeline } from "../src/components/RestaurantTimeline";
import { groupEvidenceSources } from "../src/components/detail-panel/evidenceConsolidation";
import type { Restaurant } from "../src/lib/api";
const fixture = JSON.parse(readFileSync(new URL("./fixtures/vatan-article-evidence.json", import.meta.url), "utf8"));
const renderTimeline = (row: unknown) => renderToStaticMarkup(<RestaurantTimeline restaurant={row as Restaurant} />);
const articleLinks = (html: string) => (html.match(/href="https:\/\/toddrickallen.com\//g) || []).length;

test("real Vatan press and RSS copies share one source with both excerpts retained", () => {
  const original = JSON.stringify(fixture);
  const cards = buildEvidenceFeed(fixture as Restaurant);
  const groups = groupEvidenceSources(cards);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].length, 2);
  const html = renderToStaticMarkup(<EvidenceFeed restaurant={fixture as Restaurant} />);
  assert.ok(html.includes("Additional source details"));
  assert.ok(html.includes("giant banner hanging"));
  assert.ok(html.includes("No service or date claim"));
  assert.equal(articleLinks(renderTimeline(fixture)), 1);
  assert.equal(JSON.stringify(fixture), original, "display never mutates source history");
});

test("different dated revisions and different article titles remain timeline events", () => {
  for (const change of [{article_published_at:"2026-07-15",source_event_date:"2026-07-15"}, {article_title:"Vatan owner interview"}]) {
    const row=structuredClone(fixture);
    Object.assign(row.evidence.media_feed, change);
    assert.equal(articleLinks(renderTimeline(row)),2);
  }
});

test("multiple normalized press articles group only with their own destination", () => {
  const row=structuredClone(fixture);
  row.evidence.press_coverage.normalized.cards.push({...row.evidence.press_coverage.normalized.cards[0],post_url:"https://toddrickallen.com/second-story/",title:"A second report",caption:"Owner confirms a different detail"});
  const groups=groupEvidenceSources(buildEvidenceFeed(row as Restaurant));
  assert.deepEqual(groups.map(g=>g.length).sort(),[1,2]);
  const html=renderToStaticMarkup(<EvidenceFeed restaurant={row as Restaurant}/>);
  assert.ok(html.includes("Owner confirms a different detail"));
});

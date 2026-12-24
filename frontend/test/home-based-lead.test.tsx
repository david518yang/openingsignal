import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DetailPanelHeader } from "../src/components/detail-panel/DetailPanelHeader";
import { RestaurantCardCompact } from "../src/components/RestaurantCardCompact";
import { TooltipProvider } from "../src/components/ui/tooltip";
import type { Restaurant } from "../src/lib/api";
import { homeLead } from "../src/lib/home-based-lead";
import { toPublicLead } from "../src/lib/public-lead";

// The app bundler supplies the classic JSX runtime; mirror it for this fixture.
(globalThis as { React?: typeof React }).React = React;

// A row that still holds the street: the worst case the card must survive.
const leaky: Restaurant = {
  id: "home-fixture",
  restaurant_name: "Example Tacos",
  address: "418 Alder St, Springfield, IL 62704",
  city: "Springfield",
  state: "IL",
  zip_code: "62704",
  tags: ["home_based", "mobile_food", "home_concept_proven"],
};

const card = (restaurant: Restaurant) =>
  renderToStaticMarkup(
    <TooltipProvider>
      <RestaurantCardCompact restaurant={restaurant} />
    </TooltipProvider>
  );

const header = (restaurant: Restaurant) =>
  renderToStaticMarkup(
    <TooltipProvider>
      <DetailPanelHeader
        restaurant={restaurant}
        isSaved={false}
        isSavePending={false}
        isHydrating={false}
        hydrationError={null}
      />
    </TooltipProvider>
  );

for (const [name, render] of [["card", card], ["detail header", header]] as const) {
  test(`${name}: a proven home lead shows its city and both labels, never the street`, () => {
    const html = render(leaky);
    assert.doesNotMatch(html, /Alder|418/);
    assert.doesNotMatch(html, /Copy address|google\.com/);
    assert.match(html, /Springfield, IL 62704/);
    assert.match(html, />Home-based</);
    assert.match(html, />Mobile food</);
  });

  test(`${name}: without the proof tag nothing changes`, () => {
    const html = render({ ...leaky, tags: ["home_based", "mobile_food"] });
    assert.match(html, /418 Alder St/);
    assert.doesNotMatch(html, />Home-based<|>Mobile food</);
  });
}

test("card: other fit tags do not push the home labels out", () => {
  const html = card({ ...leaky, has_alcohol_license: true, lead_kind: "retail" });
  assert.match(html, />Home-based</);
  assert.match(html, />Mobile food</);
});

test("one label when only one tag is set; the proof tag alone is not a home lead", () => {
  assert.deepEqual(homeLead({ ...leaky, tags: ["home_based", "home_concept_proven"] })?.labels, ["Home-based"]);
  assert.equal(homeLead({ ...leaky, tags: ["home_concept_proven"] }), null);
  assert.equal(homeLead({ ...leaky, tags: undefined }), null);
});

test("the three tags pass the API's allow-list, and the card built from that answer is labelled", () => {
  const answer = toPublicLead({ ...leaky, tags: [...(leaky.tags ?? []), "internal_review_note"] });
  assert.deepEqual(answer.tags, leaky.tags);

  for (const html of [card(answer), header(answer)]) {
    assert.match(html, />Home-based</);
    assert.match(html, />Mobile food</);
    assert.match(html, /Springfield, IL 62704/);
    assert.doesNotMatch(html, /Alder|418/);
  }
});

import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { RestaurantCardCompact } from "../src/components/RestaurantCardCompact";
import { TooltipProvider } from "../src/components/ui/tooltip";
import type { Restaurant } from "../src/lib/api";

// The app bundler supplies the classic JSX runtime; mirror it for this fixture.
(globalThis as { React?: typeof React }).React = React;

const render = (restaurant: Restaurant) =>
  renderToStaticMarkup(
    <TooltipProvider>
      <RestaurantCardCompact restaurant={restaurant} />
    </TooltipProvider>
  );

const base: Restaurant = {
  id: "card-fixture",
  restaurant_name: "Marrow & Vine",
  address: "418 Alder St, Springfield, IL",
};

test("a lead with no contact says so and still offers Save", () => {
  const card = render(base);
  assert.match(card, /No contact yet/);
  assert.match(card, /aria-label="Save location"/);
});

test("a lead with a phone shows it once, without a confidence score", () => {
  const card = render({
    ...base,
    people: [{ name: "Ana Example", role: "Owner", phone: "3125550100", confidence: 0.92 }],
  });

  assert.match(card, />\(312\) 555-0100</);
  assert.doesNotMatch(card, /No contact yet|Phone confidence|92%/);
});

test("evidence icons sit on the address line; no signals means no icons", () => {
  const card = render({ ...base, signal_instagram: true, instagram_handle: "marrowandvine" });
  assert.match(card, /418 Alder St<\/span><span[^>]*><span role="img" aria-label="Instagram" title="Instagram: [^"]+"/);
  assert.doesNotMatch(card, /\d+ signals?</);
  assert.doesNotMatch(render(base), /role="img"/);

  const phoneOnly = render({
    ...base,
    phone_numbers: [{ number: "3125550100", contact_type: "business phone" }],
  });

  assert.doesNotMatch(phoneOnly, /role="img"/);
});

test("signal chips and fit tags share one row; no chips means no empty row", () => {
  const chips = render({
    ...base,
    has_alcohol_license: true,
    display_badges: [
      { key: "turnover", label: "Turnover Signal", icon: "Repeat", tone: "purple", kind: "signal" },
    ],
  });

  assert.match(chips, /flex-wrap items-center gap-1"><div class="[^"]*contents[^"]*">.*Turnover Signal.*<\/div><div[^>]*title="Alcohol"/);
  assert.doesNotMatch(render(base), /flex-wrap/);
});

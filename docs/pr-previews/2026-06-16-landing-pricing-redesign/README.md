# Landing + Pricing Redesign Preview

This preview documents the landing page and pricing page changes in PR #25.

## What Changed

- Made the RestaurantMap preview the main hero visual instead of a separate lower-page preview.
- Tightened the hero into a single map-backed surface with a translucent product panel, centered hero lockup, green primary CTA, and restaurant-team logo carousel.
- Rebuilt the rotating lead text so the active phrase is measured at runtime and the `Find` line stays visually centered while the phrase width animates.
- Simplified mobile: large hero text first, inline CTAs, restaurant-team logos, and the map directly underneath.
- Redesigned pricing into a clearer comparison page with plan differentiation, capability scales, and grandfathered pricing language.

## Rotating Lead Text

The hero randomizes this list on first load, then loops through it:

- Preopen Leads
- New Restaurant Openings
- Tenant Improvement Buildouts
- New Social Media Accounts
- Mobile Food Facilities
- Catering Operations
- Quick Service Restaurants
- Full Service Restaurants

## Landing Desktop

| Before | After |
| --- | --- |
| ![Landing desktop before](https://github.com/david518yang/openingsignal/blob/design/rep-first-redesign/docs/pr-previews/2026-06-16-landing-pricing-redesign/landing-desktop-before.png?raw=true) | ![Landing desktop after](https://github.com/david518yang/openingsignal/blob/design/rep-first-redesign/docs/pr-previews/2026-06-16-landing-pricing-redesign/landing-desktop-after.png?raw=true) |

### Desktop Annotations

- The previous hero read more like a generic SaaS block; the new version puts the actual RestaurantMap surface behind the value proposition.
- The hero text now uses a two-line lockup: `Find [rotating lead type]` and `on OpeningSignal`.
- The OpeningSignal mark is rendered inline as an SVG-style product mark next to the wordmark.
- CTA hierarchy is clearer: `Start Free Trial` is the green primary action, with `Book a Demo` as the secondary action.
- The restaurant-team logo strip is narrower and uses a slow carousel with smoother hover slowdown.
- The signal flow now reads as a compact pipeline: Early filings -> LLM analysis -> Contact data -> Sales ready lead.

## Landing Mobile

| Before | After |
| --- | --- |
| ![Landing mobile before](https://github.com/david518yang/openingsignal/blob/design/rep-first-redesign/docs/pr-previews/2026-06-16-landing-pricing-redesign/landing-mobile-before.png?raw=true) | ![Landing mobile after](https://github.com/david518yang/openingsignal/blob/design/rep-first-redesign/docs/pr-previews/2026-06-16-landing-pricing-redesign/landing-mobile-after.png?raw=true) |

### Mobile Annotations

- Mobile now prioritizes the headline and CTA without the desktop-only feature progression pill.
- The mobile header wordmark stays hidden until the user scrolls past most of the hero, avoiding a repeated OpeningSignal wordmark above the main message.
- The rotating lead line measures the active phrase and scales only when needed so longer examples fit inside the frosted hero panel.
- The CTAs stay inline and proportionally sized, reducing vertical dead space.
- Customer logos remain visible before the map, reinforcing the buyer audience without adding extra copy.
- The RestaurantMap preview sits directly under the hero content and keeps the lead card visible in the lower portion of the map.
- The layout avoids the desktop frosted-panel treatment on mobile so the first viewport is simpler and easier to scan.

## Pricing Desktop

| Before | After |
| --- | --- |
| ![Pricing desktop before](https://github.com/david518yang/openingsignal/blob/design/rep-first-redesign/docs/pr-previews/2026-06-16-landing-pricing-redesign/pricing-desktop-before.png?raw=true) | ![Pricing desktop after](https://github.com/david518yang/openingsignal/blob/design/rep-first-redesign/docs/pr-previews/2026-06-16-landing-pricing-redesign/pricing-desktop-after.png?raw=true) |

### Pricing Annotations

- The pricing page now differentiates plans by coverage, contact enrichment, workflow depth, and team rollout instead of relying on similar flat cards.
- Grandfathering is explicit: current subscribers keep their current plan price while the subscription stays active.
- Capability scale bars make plan differences visible before the user reads every bullet.
- The `Max` tier is positioned as the strongest coverage plan for larger territories and custom AI workflows.
- The team plan is framed around onboarding, unlimited territories, and shared access instead of just a per-seat price.

## Validation

- `git diff --check`
- `npx eslint src/app/page.tsx src/app/pricing/page.tsx src/components/landing/HeroMap.tsx src/components/landing/PricingCard.tsx src/components/landing/TextPrism.tsx src/components/landing/WhatItDoesSection.tsx src/components/MechanismDiagram/index.tsx src/components/MechanismDiagram/AiAgentsCard.tsx src/components/MechanismDiagram/LeadCard.tsx src/components/MechanismDiagram/ResolverNode.tsx src/components/MechanismDiagram/SourceNode.tsx`
- `npx tsc --noEmit`
- Desktop and mobile screenshots captured for landing.
- Desktop screenshot captured for pricing.
- Screenshot capture included horizontal overflow checks.

## Design Impact

The landing page moved from a more generic SaaS composition to a product-specific first viewport. The new version shows the map, lead card, buyer logos, and sales-ready lead flow in the same hero system, which makes the value proposition faster to understand. As a SaaS landing page for OpeningSignal, this is roughly an improvement from 6/10 to 8.5/10.

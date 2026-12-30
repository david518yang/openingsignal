# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

The primary user is a field or inside sales rep at a company that sells to restaurants: POS and payments, food and beverage distribution, equipment, alcohol, payroll, online ordering, loyalty. The rep works an assigned territory (a set of ZIP codes) every day. The job is to scan new leads, decide which are worth pursuing, find the owner's contact, and reach out during buildout, before vendors are chosen and before competitors notice the account.

Sales leaders also visit: they buy seats, set territories, and judge coverage and lead quality on the marketing pages and pricing. Design work in the app optimizes for the rep.

## Product Purpose

OpeningSignal finds restaurants before they open. It reads public records every day (business registrations, building and planning permits, health plan checks, liquor license applications) plus local press, websites, Instagram and job posts. It merges every record about the same business and address into one lead with an opening stage, an estimated opening window, evidence links and, where public, owner contacts.

Success means a rep reaches the owner first, with enough evidence to trust the lead and act on it.

## Positioning

One lead per restaurant, built from many public records about the same business and address, with an opening stage and window. AI research agents write a brief on every lead (concept, operator track record, alcohol program, build size, prior use, opening estimate), re-check pre-opens against live sources, and remove leads that turn out closed, established, non-food or refiled, with the evidence logged.

Restaurants are the core product. Retail leads (retail stores, salons) are a second lead type behind a toggle on `/restaurantmap`. They are not part of the headline positioning yet.

## Operating Context

- The customer feed is the leads in the rep's ZIP codes that pass the display gate (`display_eligible`: the lead is shown to customers).
- Delivery: the lead map (`/restaurantmap`), daily updates, a weekly email, and export to Salesforce and HubSpot.
- Deep link to one lead: `/restaurantmap?id=<lead id>`.
- Pricing is a flat monthly price by coverage: Local $99/month for one metro, Regional $299/month for five, National $499/month nationwide, Enterprise custom (source: `frontend/src/components/landing/PricingCard.tsx`).
- Marketing surfaces: landing, pricing, coverage by market, industry pages, guides for sales reps, competitor comparisons, FAQ.

## Capabilities and Constraints

- Opening stages include pre-open and newly operational leads. Pre-open leads with a strong signal are shown even when operator or details are missing.
- Lead detail shows evidence with provenance, contacts with type and source, and the AI brief.
- **Light mode only.** No dark theme in the app or on the marketing site for now.
- **Stable customer UI.** Paying users rely on current layouts. Fix existing controls, filters and labels in place. Do not add new badges, filter pills or sort modes unless asked.

## Brand Commitments

- Name: OpeningSignal.
- **Keep the landing hero:** a centered hero with the TextPrism animated headline (`frontend/src/components/landing/TextPrism.tsx`), the Inter font, and the cream, ink and emerald brand colors stay as they are. Landing changes are targeted improvements inside this system, not a new look.
- Voice: minimal, informative, concise and confident. Plain words; no hedging in customer-facing contact copy.

## Evidence on Hand

- Coverage numbers in `PROOF` (`frontend/src/lib/competitors.ts`), read from prod as of 2026-11-14: 14,700+ leads, 7,000+ pre-open, 48 states, 2,000+ cities, 5,600+ added in the last 30 days, 180+ source feeds, 5 to 6 records per lead. Update them together and only from prod.
- Real lead examples for UI work: `frontend/src/app/detail-panel-preview/fixtures.json`, `frontend/src/app/evidence-gallery/examples.json`.
- No customer testimonials or logos are recorded here. Do not invent them.

## Product Principles

- Prioritize sales action: show what helps a rep decide to contact, save or skip a lead.
- Make evidence compact and credible: enough provenance to earn trust, no repeated source chrome or low-value metadata.
- Design for fast scanning: lists, maps, contacts and detail panels stay dense, legible and predictable.
- Change the customer UI carefully: improve what exists before adding anything new.
- Claim only what the data proves: every number and claim traces to prod data or a real source.

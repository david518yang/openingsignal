# OpeningSignal frontend design and UX audit

Date: 2026-07-21

Scope: all 32 page entry points, the shared application shell, and all 24 files in `src/components/ui`

## Executive summary

OpeningSignal already has a strong, recognizable marketing language: warm neutral surfaces, dark green-black type, restrained emerald accents, real source marks, compact copy, and clear sales-oriented hierarchy. The core product also has good foundations in Inter, Lucide, Radix primitives, Tailwind, visible focus treatment, and responsive layouts.

The main system problem is convergence. Marketing, onboarding, authentication, and the lead product evolved into partially separate visual systems. The repository had one color/radius token set, but no named brand surfaces, elevation hierarchy, motion timing, or component density contract. As a result, components that perform the same job use different heights, radii, shadows, capitalization, loading treatments, and neutral palettes. The largest product views then compensate with local utility strings and magic numbers.

This PR standardizes the safe foundation without redesigning product workflows. It adds semantic brand/elevation/motion tokens, normalizes the shared card and form controls, makes the authentication flow part of the OpeningSignal visual family, improves the pricing seat control, closes accessibility gaps, and adds a repeatable visual audit harness. Larger choices—especially unifying the product palette and decomposing the evidence system—remain recommendations because they need product/design agreement and authenticated-state review.

## Method

- Reviewed every route entry point and grouped the 32 routes into marketing, authentication, onboarding, core product, account/team, checkout, demos, and status flows.
- Read the application shell and all 24 local UI primitive files.
- Inspected the largest product surfaces, including the restaurant map/layout, timeline, control panel, compact lead card, settings, and evidence feed.
- Captured 11 representative routes at 1440 × 1000 and 390 × 844 with reduced motion enabled.
- Ran DOM checks for overflow, landmarks, heading outlines, missing image alt text, unlabeled buttons, duplicate IDs, and controls below 36px.
- Ran TypeScript, lint, and production-build validation after implementation.

The screenshot harness is available as `npm run audit:design`. It writes PNGs and an `audit.json` report; its base URL, phase, output path, and optional comma-separated route subset are configurable with `DESIGN_AUDIT_BASE_URL`, `DESIGN_AUDIT_PHASE`, `DESIGN_AUDIT_OUTPUT`, and `DESIGN_AUDIT_ROUTES`.

## Baseline results

Across the 20 successful public-state captures:

- No horizontal overflow was detected at either viewport.
- No visible unlabeled buttons or images without an `alt` attribute were detected.
- 52 controls measured below 36px in at least one dimension. Several are intentionally dense desktop controls, but the pricing seat stepper was only about 18px tall per action.
- Five distinct rendered surfaces lacked a semantic `main` landmark in at least one tested state. Authentication was the highest-confidence customer-facing case.
- `/coverage` returned 404 in both viewports. Its page explicitly calls `notFound()` while a separate coverage marketing component remains in source.
- Authenticated routes redirected to sign-in as expected in the public test context, so full map, settings, team, and lead-detail states were reviewed statically rather than claimed as visually exercised.

Repository-level indicators explain the drift:

- 856 hex color literals appear across TS, TSX, and CSS. Some are legitimate source/department brand colors or data visualizations, but many repeat neutral and product colors that should be semantic tokens.
- 132 inline style objects remain. Many are justified for computed map/animation geometry, while fixed visual styles should continue moving to tokens or variants.
- Radius usage includes the standard Tailwind scale plus more than a dozen recurring arbitrary values.
- Elevation uses every stock shadow level plus multiple bespoke shadows. Decorative marketing art can remain bespoke; controls, cards, menus, and overlays should not.
- The largest evidence component is over 6,800 lines, which makes visual normalization and missing-field behavior expensive to reason about.

## What is working well

### Identity and hierarchy

- Marketing pages use a distinctive warm/emerald identity with concise language and sales-relevant visuals.
- Inter is loaded once through `next/font`, with JetBrains Mono reserved for code-like content.
- Landing and industry pages have clear headings, readable measure, and useful responsive reductions.
- The interface generally avoids ornamental icon overload and predominantly uses one outlined icon family, Lucide.

### Accessibility and responsiveness

- Shared primitives already expose visible focus rings and disabled states.
- Radix is used for core dialog, sheet, select, tooltip, tabs, and checkbox behavior.
- Tested public surfaces did not overflow horizontally at 390px.
- Tested visible buttons had accessible names, and tested images had explicit alt behavior.
- The rotating hero phrase is correctly hidden from assistive technology while the heading exposes a stable accessible label.
- Several high-motion landing components already have local reduced-motion handling.

### Product density

- Lead cards and the detail panel prioritize scannability and fit the high-frequency sales workflow better than a spacious generic dashboard would.
- Evidence rendering already recognizes many real source classes and uses genuine source/service marks in key link treatments.

## Findings and recommendations

### 1. The application has multiple visual languages

Marketing and the newer onboarding surfaces use cream, near-black green, and emerald. Authentication previously used the generic blue/slate token theme. The core map/detail product is also blue/slate-heavy. This makes sign-in feel detached from the product a user just evaluated and creates ambiguity about which palette is canonical.

**Implemented:** authentication now uses a shared warm brand shell, the real OpeningSignal mark, emerald primary actions, semantic page structure, and the existing compact form layout.

**Decision required:** choose whether emerald becomes the action color throughout the signed-in product or remains a marketing/onboarding accent. Do this as a reviewed migration with map/detail screenshots; do not globally replace `primary` in one mechanical change because blue currently encodes selected states and information in the product.

### 2. Tokens stopped at colors and one radius

The previous theme had functional color variables and a single radius, but components still chose their own warm surfaces, shadows, motion durations, and radii.

**Implemented:** semantic tokens now cover brand, warm surfaces/borders, control/surface/overlay radii, surface/raised/overlay elevation, and standard motion timing/easing. Shared button, input, card, select, dialog, and toast primitives consume them.

**Next:** migrate repeated neutral and warm literals when a component is already being touched. Preserve genuine third-party, jurisdiction, evidence-type, chart, and decorative illustration colors as data/brand values rather than forcing them into UI tokens.

### 3. Shared controls did not share a density contract

Default buttons and inputs were 36px while selects were 40px. Small buttons were 32px, landing CTAs supplied bespoke heights, and the pricing seat actions were stacked into roughly 18px targets.

**Implemented:** default button, icon button, input, and select controls now share a 40px baseline. Explicit small controls remain available for dense desktop contexts. The pricing cadence is at least 36px tall and the team stepper uses horizontal, full-height minus/plus controls with clear accessible names.

**Next:** define three documented densities rather than chasing one universal size: 40px default, 36px compact, and 32px data-dense desktop-only. Mobile should not inherit data-dense targets without an expanded hit area.

### 4. Static cards looked interactive

The shared `Card` primitive added a stronger shadow on every hover, including settings sections, auth forms, metrics, and other non-clickable surfaces. That creates a false affordance and makes elevation move without a state change.

**Implemented:** static cards now use stable surface elevation. Interactive cards retain explicit local hover treatments, which makes the behavior intentional and searchable.

### 5. Typography is consistent at the font level, not at the role level

The entire app uses Inter, but global CSS makes every heading bold while individual screens frequently override size, weight, line height, and tracking. Evidence and demo components contain 8–11px text that is compact but can become illegible, especially when it carries primary facts rather than metadata.

**Decision required:** establish role tokens (`page-title`, `section-title`, `card-title`, `body`, `metadata`, `label`) and map them to a small responsive scale. Evidence metadata may use 11–12px; primary evidence facts should not. Remove the blanket heading weight only after the role migration, not before.

### 6. Overlay and feedback primitives are only partly normalized

- Dialog and Sheet use different overlay opacity, radius, elevation, and open/close durations.
- `dropdown-menu.tsx` is implemented with Popover rather than menu semantics, so it does not provide the full keyboard/typeahead behavior expected from a menu.
- `scroll-area.tsx` is an overflow wrapper rather than a full scroll-area primitive.
- `sonner.tsx` is a custom in-memory toaster despite its name, which makes library expectations misleading.
- Settings imports Radix dialog behavior directly in places instead of consistently composing the shared dialog.

**Implemented:** shared dialog/select/toast elevation and surface radius now follow tokens; the toast dismiss button has an accessible name and toast placement respects narrow mobile gutters.

**Decision required:** either rename the custom toast module to reflect ownership or adopt the actual Sonner package; migrate the dropdown to Radix Menu only after keyboard interaction tests are added; decide whether custom scrollbars are actually needed before adding another abstraction.

### 7. Motion is plentiful and inconsistently scoped

The codebase uses many `transition-all` declarations, multiple duration values, hover lifts, glow loops, marquees, and Framer Motion sequences. Local reduced-motion rules exist but did not guarantee coverage for future animations.

**Implemented:** named duration/easing tokens are available to primitives, unnecessary default button/card lift was removed, and a global reduced-motion safeguard collapses animation/transition duration while preserving final visual state.

**Next:** replace `transition-all` with the properties that actually change when components are touched. Keep expressive motion in marketing diagrams; product controls should primarily transition color, border, shadow, and intentional transforms.

### 8. Page shells and loading states drift

Auth sign-in/sign-up duplicated full-screen wrappers and plain `Loading...` states. Elsewhere loading uses text, one of several spinner sizes, pulsing blocks, or skeletons. Demos do not always expose production-quality landmarks.

**Implemented:** one shared auth shell now owns the landmark, brand context, layout, and labeled loading state. Sign-in/sign-up capitalization, internal navigation, field names, and autocomplete metadata are normalized.

**Next:** create a small page-state vocabulary: inline spinner for actions, skeleton for content whose geometry is known, and one compact empty/error state per surface density. Demo-only routes should be excluded from production navigation or brought up to the same semantic standard.

### 9. Layout, spacing, and layering are locally coherent but not systemized

Marketing pages consistently use centered wide containers, but app, auth, onboarding, settings, demo, and status pages each define their own gutters and maximum widths. That is reasonable across distinct modes; the drift appears within modes, where equivalent panels use different card padding and page-header spacing. The codebase also contains 66 explicit z-index utilities and several raw overlay values without a documented layer scale. Standard Tailwind breakpoints coexist with custom 390px/430px thresholds, mostly to preserve compact marketing/pricing compositions.

**Implemented:** the duplicated auth viewport/gutter/width behavior now lives in one shell, and shared surfaces consume radius/elevation tokens.

**Decision required:** define layout primitives per mode rather than one universal container: `MarketingSection`, `AppPanel`, and `FormShell`. Add named layer tokens for base, sticky chrome, dropdown, overlay, and toast. Keep custom breakpoints only when component content—not a device label—requires them.

### 10. Evidence is feature-rich but structurally expensive

Evidence rendering supports many source-specific fields, but the main feed has accumulated source logic, normalization, icons, layout, fallbacks, and interaction behavior in one very large component. This increases the chance that one department renders differently from another equivalent permit/license source and makes missing-field robustness harder to verify.

**Decision required:** decompose by evidence meaning rather than department: permits/buildout, health/food license, alcohol/license, social announcement, press/article, web/directory, hiring, and ordering/POS links. Each family should own a compact field-priority schema, missing-field fallback, source identity slot, freshness/provenance line, and optional action. Departments and websites remain data passed into those families, with genuine marks where available.

### 11. CSP and external media policy are out of sync with runtime behavior

The root layout includes Vercel and Google analytics, but the CSP previously blocked Vercel’s script and Google analytics connection endpoints. Evidence demos also reference arbitrary external editorial images that the image policy blocks.

**Implemented:** the configured Vercel analytics script and observed Google analytics connection endpoints are now allowed explicitly.

**Decision required:** do not allow all HTTPS images just to make arbitrary evidence thumbnails work. Use an image proxy/allowlist service, store approved evidence media, or render a source-mark fallback. `/coverage` should also be either intentionally removed/gated or restored, because route source plus a public 404 is ambiguous.

## Shared component disposition

| Family | Current state | Recommendation |
| --- | --- | --- |
| Button, input, select, card | Widely reused; previous height/elevation drift | Standardized in this PR; keep explicit compact variants for dense product use |
| Checkbox, switch, toggle group, tabs | Radix-backed and generally consistent | Add story/fixture coverage for focus, disabled, mixed/indeterminate, and mobile wrapping |
| Dialog, sheet, popover, tooltip | Sound Radix behavior, inconsistent visual overlay vocabulary | Finish token migration and add focus-return/escape tests before changing behavior |
| Dropdown menu | Popover-backed implementation with menu-like styling | Migrate to Radix Menu for arrow keys, typeahead, and menu semantics |
| Alert and toast | Alert semantics are sound; toaster is custom and misleadingly named | Pick custom ownership or real Sonner; standardize success/error foreground contrast |
| Badge, chips, pipeline stages | Shared badge exists, but many feature-specific pills remain | Consolidate by semantic role—status, source, filter, count—not by screen |
| Progress, skeleton, loading | Primitives exist, but pages mix text, spinners, pulse blocks, and skeletons | Document when each state is used and provide compact page-state compositions |
| Avatar and empty states | Avatar primitive exists; empty states are mostly feature-local | Share layout/icon/text/action structure while allowing domain-specific copy |
| Table/list | No common table primitive; lists are hand-built for each density | Add only when two production tables share sorting/selection behavior; avoid premature abstraction |
| Scroll area | Thin `overflow-auto` wrapper | Keep simple or rename; add a full primitive only if scrollbar controls are required |

## Implemented in this PR

| Area | Change | Why |
| --- | --- | --- |
| Tokens | Added brand, warm surface, radius, elevation, and motion tokens | Gives primitives a stable vocabulary without replacing product-state colors |
| Buttons/forms | Normalized default controls to 40px and consistent focus/elevation transitions | Removes button/input/select height drift |
| Cards | Removed universal hover elevation | Static surfaces no longer imply clickability |
| Auth | Added one branded semantic shell; normalized copy, links, autocomplete, loading | Connects acquisition to sign-in and removes duplicated wrappers |
| Pricing | Enlarged cadence and seat controls; changed the stepper to horizontal minus/value/plus | Fixes the smallest high-value touch targets without expanding the card excessively |
| Overlays/feedback | Tokenized select/dialog/toast elevation; labeled dismiss action; fixed mobile toast gutters | Improves consistency and screen-reader behavior |
| Motion | Added a global reduced-motion safety net | Covers future/local animation gaps |
| Runtime policy | Aligned CSP with analytics already mounted by the app | Stops configured analytics from being blocked by first-party policy |
| Tooling | Added repeatable desktop/mobile screenshot and DOM audit command | Makes visual regressions reviewable in future PRs |

## Before and after

### Sign in — desktop

| Before | After |
| --- | --- |
| ![Sign-in before](./design-audit/before/signin-desktop.png) | ![Sign-in after](./design-audit/after/signin-desktop.png) |

### Sign in — mobile

| Before | After |
| --- | --- |
| ![Mobile sign-in before](./design-audit/before/signin-mobile.png) | ![Mobile sign-in after](./design-audit/after/signin-mobile.png) |

### Sign up — desktop and mobile

| Viewport | Before | After |
| --- | --- | --- |
| Desktop | ![Sign-up before](./design-audit/before/signup-desktop.png) | ![Sign-up after](./design-audit/after/signup-desktop.png) |
| Mobile | ![Mobile sign-up before](./design-audit/before/signup-mobile.png) | ![Mobile sign-up after](./design-audit/after/signup-mobile.png) |

### Pricing — desktop

| Before | After |
| --- | --- |
| ![Pricing before](./design-audit/before/pricing-desktop.png) | ![Pricing after](./design-audit/after/pricing-desktop.png) |

The pricing page intentionally changes very little visually; the material difference is the billing and seat-control hit area and the clearer horizontal seat stepper.

## Prioritized follow-up

1. **High impact:** decompose evidence into meaning-based card families with explicit missing-field contracts and source-mark slots.
2. **High impact:** review the signed-in map/detail palette and decide whether the emerald brand action color should replace or coexist with product blue.
3. **High impact:** add authenticated visual regression fixtures for map, selected lead, evidence variants, filters, settings, and team management.
4. **Medium:** migrate dropdown behavior to a true menu primitive and unify Dialog/Sheet overlay behavior through interaction tests.
5. **Medium:** introduce typography roles and remove tiny primary facts from evidence cards.
6. **Medium:** define an evidence image proxy/allowlist policy and resolve the public `/coverage` route state.
7. **Nice to have:** consolidate loading/empty/error state components and retire misleading primitive names.
8. **Nice to have:** migrate repeated hardcoded neutral styles opportunistically; leave decorative and third-party colors explicit.

## Guardrails for future work

- Use semantic tokens for reusable UI surfaces; keep data/source colors close to the data.
- A card gets hover elevation only when the entire surface is actionable.
- Default controls are 40px; compact controls require an intentional density context; mobile hit areas should not be data-dense.
- Prefer Lucide for interface actions and genuine source marks for evidence identity.
- New overlays should compose the shared primitive instead of importing Radix directly into feature code.
- Every new page needs one `main`, a logical heading outline, labeled loading/error state, keyboard-visible focus, and a 390px screenshot.
- Evidence families own field priority and fallbacks; individual departments should supply data, not fork presentation.

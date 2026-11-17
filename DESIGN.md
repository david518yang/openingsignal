---
name: OpeningSignal
description: Restaurant leads before they open, laid out like a focused sales desk.
colors:
  desk-ink: "hsl(218 34% 13%)"
  desk-background: "hsl(210 30% 97%)"
  desk-card: "hsl(0 0% 100%)"
  desk-primary: "hsl(206 96% 34%)"
  desk-primary-foreground: "hsl(210 40% 98%)"
  desk-secondary: "hsl(210 28% 93%)"
  desk-muted: "hsl(210 23% 92%)"
  desk-muted-foreground: "hsl(218 18% 39%)"
  desk-border: "hsl(214 24% 86%)"
  desk-destructive: "hsl(0 82% 56%)"
  signal-emerald: "#10B981"
  signal-emerald-deep: "#047857"
  signal-emerald-deeper: "#065f46"
  signal-warning: "hsl(38 92% 55%)"
  brand-ink: "#17211c"
  paper-cream: "#f6f1e9"
  paper-sheet: "#fffdf8"
  paper-rule: "#ded7ca"
  forest-moss: "#315748"
  forest-deep: "#16281d"
  map-sage: "#eef3ed"
  paper-muted-text: "#4e584f"
typography:
  display:
    fontFamily: "Inter, system-ui, -apple-system, sans-serif"
    fontSize: "3.66rem"
    fontWeight: 600
    lineHeight: 1.04
    letterSpacing: "normal"
  headline:
    fontFamily: "Inter, system-ui, -apple-system, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 600
    lineHeight: 1.25
  title:
    fontFamily: "Inter, system-ui, -apple-system, sans-serif"
    fontSize: "13px"
    fontWeight: 600
    lineHeight: 1.375
  body:
    fontFamily: "Inter, system-ui, -apple-system, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.43
  label:
    fontFamily: "Inter, system-ui, -apple-system, sans-serif"
    fontSize: "11px"
    fontWeight: 600
    lineHeight: 1.33
  micro:
    fontFamily: "Inter, system-ui, -apple-system, sans-serif"
    fontSize: "10px"
    fontWeight: 500
    lineHeight: 1.4
    fontFeature: "tnum"
  mono:
    fontFamily: "JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  sm: "6px"
  control: "0.625rem"
  surface: "0.75rem"
  overlay: "1rem"
  paper-card: "1.35rem"
  stage: "2.35rem"
  pill: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  2xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.desk-primary}"
    textColor: "{colors.desk-primary-foreground}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "8px 16px"
    height: "40px"
  button-outline:
    backgroundColor: "{colors.desk-background}"
    textColor: "{colors.desk-ink}"
    rounded: "{rounded.control}"
    padding: "8px 16px"
    height: "40px"
  button-outline-hover:
    backgroundColor: "{colors.desk-secondary}"
  button-ghost:
    textColor: "{colors.desk-ink}"
    rounded: "{rounded.control}"
    padding: "8px 16px"
    height: "40px"
  button-cta:
    backgroundColor: "{colors.signal-emerald-deep}"
    textColor: "{colors.paper-sheet}"
    rounded: "0.9rem"
    padding: "12px 24px"
  button-cta-hover:
    backgroundColor: "{colors.signal-emerald-deeper}"
  input:
    backgroundColor: "{colors.desk-background}"
    textColor: "{colors.desk-ink}"
    rounded: "{rounded.control}"
    padding: "8px 12px"
    height: "40px"
  card:
    backgroundColor: "{colors.desk-card}"
    textColor: "{colors.desk-ink}"
    rounded: "{rounded.surface}"
  paper-card:
    backgroundColor: "{colors.paper-sheet}"
    textColor: "{colors.brand-ink}"
    rounded: "{rounded.paper-card}"
    padding: "40px 32px"
  chip-stage:
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "2px 8px"
---

# Design System: OpeningSignal

## Overview

**Creative North Star: "The Field Desk"**

OpeningSignal is a focused sales intelligence desk. A rep sits down with calm paper surfaces, dense readable records, and one green signal that says what to act on. The system is quiet so the lead can be loud: the opening stage, the window, the evidence, the contact.

The system has two registers that share Inter, emerald, and restraint. The **brand register** (landing, pricing, coverage, guides) is warm paper: cream ground, ink type, soft lifted sheets, and a live map stage behind a centered hero. The **desk register** (the logged-in app: map, lead list, detail panel, settings) is cool and flat: slate neutrals, white cards with hairline borders, a blue action color, and pastel status chips. Both are deliberate. Neither should borrow the other's surfaces.

Density is a feature on the desk. Lead cards carry five or six facts in 10 to 13px type with tabular numbers, and they still scan in a glance. The brand register breathes more, but it stays plain: no serif display faces, no editorial left-aligned heroes, no gradient buttons, no decorative accent bars.

**Key Characteristics:**
- Inter for everything; JetBrains Mono only for code and IDs.
- Light mode only. Dark tokens exist in CSS but are unused.
- Emerald means signal and action; it is never decoration.
- Desk register is flat and dense; brand register is warm and lifted.
- Status is told with tinted chips and small colored dots, not big fills.

## Colors

Two neutral families (cool slate on the desk, warm paper on the brand side) around one emerald signal, with blue reserved for app actions.

### Primary
- **Signal Emerald** (`signal-emerald`): the brand mark color. Map pins, the logo, live-signal dots, highlighted words in the hero, and success states.
- **Deep Field Emerald** (`signal-emerald-deep`): the marketing CTA fill. Hover goes one step darker to `signal-emerald-deeper`.
- **Desk Blue** (`desk-primary`): the app's action color. Default buttons, focus rings, links, and text selection inside the logged-in product.

### Secondary
- **Forest Moss** (`forest-moss`) and **Forest Floor** (`forest-deep`): deep greens for marketing illustrations, pricing accents, and the coverage page's dark panels.

### Tertiary
- **Status hues** (Tailwind rose, orange, amber, blue, purple, slate at 50/200/700): stage and evidence chips only. Each chip is a 50 tint background, 200 border, and 700 text of one hue.
- **Signal Amber** (`signal-warning`): warnings and "name pending" states.

### Neutral
- **Desk Ink** (`desk-ink`): app body text and headings.
- **Desk Mist** (`desk-background`): app page ground, under a faint top-right radial wash of `hsl(205 60% 96%)`.
- **Card White** (`desk-card`): lead cards, panels, popovers.
- **Slate Rule** (`desk-border`): hairline borders and input strokes.
- **Slate Whisper** (`desk-muted-foreground`): secondary text. Lists also lean on Tailwind slate/gray 400 to 600 for meta lines.
- **Brand Ink** (`brand-ink`): marketing headings and body text.
- **Cream Paper** (`paper-cream`): marketing page ground.
- **Fresh Sheet** (`paper-sheet`): marketing cards and the hero sheet.
- **Paper Rule** (`paper-rule`): marketing borders.
- **Map Sage** (`map-sage`): the hero map stage ground.

### Named Rules
**The One Signal Rule.** Emerald marks a live opening or the next action. If emerald appears on something that is neither, remove it.

**The Register Rule.** Cream, paper, and forest tones stay on marketing pages. Slate, white cards, and Desk Blue stay in the app. A surface uses one register.

## Typography

**Display Font:** Inter (with system-ui, -apple-system, sans-serif)
**Body Font:** Inter
**Label/Mono Font:** JetBrains Mono for code and identifiers only

**Character:** One neutral grotesk does every job, so hierarchy comes from size, weight, and color. The voice is plain and exact, like a well-kept record.

### Hierarchy
- **Display** (600, 1.56rem mobile to 3.66rem xl, 1.02 to 1.04): the landing hero headline with the TextPrism animated phrase. One per page.
- **Headline** (600, 1.5rem to 2.25rem, ~1.25): marketing section heads and the final CTA.
- **Title** (600, 13px, 1.375): lead names on desk cards. Truncate on one line.
- **Body** (400, 0.875rem, ~1.43): default app text and marketing paragraphs (0.9 to 1.01rem in the hero). Keep marketing paragraphs under ~27rem wide.
- **Label** (600, 11px): stage chips, eyebrows (uppercase, normal tracking), and section labels.
- **Micro** (500, 10px, tabular numbers): dates, counts, distances, and source meta on cards.

### Named Rules
**The No Serif Rule.** Display type is Inter. A serif or "editorial" display face was tried and rejected.

**The Tabular Rule.** Any number a rep compares (dates, counts, windows, prices) uses tabular figures.

## Layout

The app is a full-height map with a lead list and a slide-in detail panel. Lists are dense: card padding is about 12px vertical and 14 to 18px horizontal, with 4 to 10px gaps between fact rows. A fixed left icon sidebar (5rem) pads the page content on desktop; at 640px and below the content drops that padding.

Marketing pages center on a cream ground. The hero is a framed map stage (max 1240px wide, 16:9 on desktop, square on tablet, 3:5 on mobile) with a centered frosted paper sheet holding the headline and CTA. Sections below use centered containers (max 4xl to 1400px) with 2rem side padding.

Spacing follows Tailwind's 4px steps. Fractional steps (1.5, 2.5, 3.5) are common on the desk where density matters.

### Named Rules
**The Centered Hero Rule.** The landing hero stays centered over the live map. Do not move it to a left-aligned editorial layout.

## Elevation & Depth

The desk is flat. Cards, inputs, and buttons carry a 1px ambient shadow (`shadow-surface`) and a hairline border; tone and borders separate layers. Lift appears only for floating things: popovers, the slide-in panel, and dialogs (`shadow-overlay`).

The brand register lifts. Paper sheets and the map stage float on soft, warm-tinted shadows built from `rgba(36,42,38,…)`, from 0.04 to 0.16 alpha. The hero sheet adds a backdrop blur over the map.

### Shadow Vocabulary
- **Surface** (`box-shadow: 0 1px 2px hsl(218 34% 13% / 0.06)`): app cards, inputs, buttons at rest.
- **Raised** (`box-shadow: 0 10px 30px hsl(150 18% 11% / 0.10)`): hovered or selected app elements that need to stand out.
- **Overlay** (`box-shadow: 0 24px 64px hsl(218 34% 13% / 0.18)`): popovers, sheets, dialogs.
- **Paper Lift** (`box-shadow: 0 24px 70px rgba(36,42,38,0.08)`): marketing cards.
- **Stage Lift** (`box-shadow: 0 26px 76px rgba(36,42,38,0.14)`): the hero map stage on desktop.
- **CTA Lift** (`box-shadow: 0 16px 26px rgba(4,120,87,0.26)`): emerald marketing CTAs; grows on hover.

### Named Rules
**The Flat Desk Rule.** In the app, a resting surface never gets more than `shadow-surface`. Bigger shadows mean "this floats".

## Shapes

Corners are soft and get rounder as surfaces get bigger and more public. App controls use 10px (`control`), app cards 12px (`surface`), overlays 16px (`overlay`). Marketing cards use about 1.35rem, the hero sheet 1.45 to 1.8rem, and the map stage up to 2.35rem. Chips, badges, and status dots are full pills. Borders are 1px hairlines; there are no thick or colored side borders.

## Components

### Buttons
Quiet and exact on the desk; confident and lifted on marketing pages.
- **Shape:** gently rounded (`control`, 10px). Small and large sizes drop to 6px.
- **Primary (desk):** Desk Blue fill, near-white text, 14px medium, 40px tall, 16px side padding, `shadow-surface`. Hover drops to 90% opacity.
- **Outline / Ghost (desk):** hairline border on the page ground, or no border; hover fills with `desk-secondary`.
- **CTA (brand):** Deep Field Emerald fill, white 600 text, ~0.9rem radius, CTA Lift shadow. Hover darkens, rises 2px, and deepens the shadow.
- **Focus:** 2px ring in the ring color with a 2px offset. Press scales to 0.99 (0.98 on CTAs); reduced motion removes the transform.

### Chips
- **Stage chips:** full pills, 11px semibold, 50-tint background, 200 border, 700 text of one status hue (rose urgent, orange soon, blue in progress, amber name pending, slate early).
- **Coverage / signal chips:** same shape, 10px medium, tighter padding.
- **Stage dots:** small solid dots in the 300 to 500 step of the same hue.

### Cards / Containers
- **Corner Style:** 12px on the desk, ~1.35rem on marketing.
- **Background:** Card White on the desk, Fresh Sheet on marketing.
- **Shadow Strategy:** Surface on the desk, Paper Lift on marketing (see Elevation & Depth).
- **Border:** 1px Slate Rule or Paper Rule.
- **Internal Padding:** about 12 by 14px for lead cards; 24 to 40px for marketing cards.

### Inputs / Fields
- **Style:** 40px tall, 10px radius, 1px Slate Rule stroke on the page ground, `shadow-surface`, 16px text on mobile and 14px from md up.
- **Focus:** border turns to the ring color with a 2px ring at 25% opacity.
- **Disabled:** 50% opacity, not-allowed cursor.

### Navigation
- **Desk:** a fixed icon sidebar on the left (5rem wide) with a right hairline border on the page ground.
- **Brand:** a top header on cream with an industries dropdown; an optional thin announcement bar sits above it on a translucent cream band.

### Lead Card (signature)
The unit of the product. A compact white card: lead name (Title) with a stage chip on the right, an address line in gray 500, a tabular date and window line, then a wrapping row of icon-plus-fact pairs (contacts, sources, evidence) in 12.5px medium with 10px tabular meta. One card should answer "contact, save, or skip?" without opening the panel.

## Do's and Don'ts

### Do:
- **Do** keep Inter for all UI and display type, and use tabular numbers for dates, counts, and windows.
- **Do** keep the landing hero centered over the live map, with the TextPrism headline.
- **Do** use emerald only for live signals, the brand mark, and the main marketing action.
- **Do** tell status with 50/200/700 tinted pill chips and small dots.
- **Do** keep app surfaces flat: hairline border plus `shadow-surface` at rest.
- **Do** fix existing controls in place before adding new ones to the customer UI.

### Don't:
- **Don't** use a serif or "editorial" display font, or a left-aligned editorial hero with stat blocks.
- **Don't** use gradient buttons or thick colored accent bars on cards.
- **Don't** add new badges, filter pills, or sort modes to the lead list unless asked.
- **Don't** ship a dark theme; the product is light mode only.
- **Don't** bring cream and forest tones into the app, or slate and Desk Blue into marketing pages.

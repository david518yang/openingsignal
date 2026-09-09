# OpeningSignal lead and evidence review

Reviewed September 9, 2026. Recommendation: retain raw evidence, normalize it into one record model, and render that model consistently in the left card and right panel. Replace the split between thin timeline entries and separate evidence cards with expandable records. Fix identity and date semantics before adding visual prominence.

This PR implements state-aware links, issuer metadata preservation, plain record numbers, and a shared Instagram reader and redesigned Instagram component. Permit/license/entity layouts remain an interactive design proposal. Companion backend [PR #740](https://github.com/david518yang/openingsignal_backend/pull/740) implements Instagram write normalization and protects richer evidence from profile-discovery overwrites. Neither PR is merged or deployed; no production rows were changed.


## Current Instagram simplification

Instagram cards now show the branded @handle header, one relevant summary (or profile bio), one large matched image and its date. Removed all “View post” / “View photo post” text controls and the “More about this account” expansion, including its nested cards and counters. The header icon opens the primary post when available, otherwise the profile; clicking a photo opens that photo’s source post. Primary text is no longer truncated behind an expansion. Historical analysis, full post collections and profile statistics remain normalized in the data model but are not rendered in this concise card. The obsolete expanded Instagram screenshot is removed, and the older social mockup is no longer embedded on the PR. The PR now contains **19 screenshots**, including eight actual Instagram before/after captures. Browser assertions verify there are no disclosures, buttons or redundant post-link labels across the four cases.

## Previous Instagram styling

The implemented Instagram component now has a pink-to-orange gradient header with a white Instagram logo at the top left and the account handle. A handle-only card contains just that header and its profile link: no detection label, explanatory sentence or empty body. Profile-only cards display the saved bio rather than workflow language. Photos span the card body (up to 420px tall, uncropped) instead of 80px thumbnails; source-post dates and links sit directly below. Summaries use a clearer 13px / 1.65 line-height, and additional metadata stays in “More about this account.” The four implemented after views and expanded rich view have been refreshed. Browser checks confirm the gradient, white logo, handle-only text, and a desktop image width above 300px, alongside the existing 20 responsive checks. TypeScript and focused lint pass with no errors.

## Previous revision: balanced width and implemented Instagram normalization

The permit proposal now puts source actions at the right of the issuer line and primary dates at the right of the headline. Two equal-width fact groups use the body width, and expanded label/value groups form a two-column grid with long text spanning both. Review controls sit outside the product panel. This replaces the previous left-heavy alignment while retaining the measured 448px panel / 406px content width.

**Instagram is implemented application code**, not just a mockup. One reader replaces three divergent render paths. It accepts handle-only, resolver/profile, string-summary, structured-summary, coverage posts, legacy normalized cards, galleries and matched `lead_photos`. Capabilities are independent: a handle, a profile, an analysis, post content and saved image records are not interchangeable proof of completed work.

| Saved shape / defect | Before | Implemented after |
|---|---|---|
| `instagram_handle` only | May render nothing; legacy labels imply an official account | Just the @handle in the branded header |
| Profile scrape with bio/counts | Official-account framing without analysis distinction | Saved bio; account counts and additional details expandable |
| Ravine string summary + direct reel URL | Summary and direct post link disappear | Saved summary and canonical post link; ingestion date is not shown as posting date |
| Mievè current observation + older normalized analysis | Normalized cards suppress newer raw observation | Current observation first; older analysis retained with its own normalization date |
| Duplicate `/p/`, `/reel/`, mobile and tracked URLs | Multiple representations / missed photo joins | One post per shortcode; merge complementary date, caption and image fields |
| Gallery and saved photos | Images may be paired by position or shown against another post | Canonical source-post pairing only; saved images first, no unrelated photo fallback |
| More than five posts / long details | Arbitrarily truncated or hidden | Compact default; all retained posts, full captions, bio, analysis and details expandable |
| Missing/expired image objects | Broken or empty image area | Try remaining candidates, then show a small unavailable label |
| `unknown` handle / rejected identity | Invalid profile URL or stale official label | No placeholder profile link; explicit identity rejection stays suppressed |

The default Instagram card uses a compact account header, one observation, a source action and a large saved-image preview when available. Account statistics and historical analysis stay behind one disclosure. Unknown publication dates stay absent. A normalization timestamp is explicitly labeled **normalized**, not presented as a publication or analysis date. Saved image counts describe records; they do not guarantee every object is still retrievable.

### Persistence and deduplication boundary

Backend #740 retains raw extraction fields and the existing `normalized.version = 1` card shape, adding `instagram_version = 1` and capability metadata. The shared `agent.db` write boundary stamps this projection. Post URLs deduplicate by shortcode, images by URL within their source post, and repeated normalization keeps a stable timestamp when the projection is unchanged. Previously saved profile analysis remains separately dated when a newer observation is present in the same payload.

The profile resolver uses atomic insert-on-conflict-do-nothing for `instagram_analysis`: it may seed an absent row, but cannot erase an existing analysis during a concurrent enrichment. Tradeoff: profile-only discovery does not refresh an existing row; deeper enrichment remains responsible for refreshing it. Rejected attempts still have resolver-attempt storage. This is not a universal historical merge across arbitrary writers; direct SQL and other direct table writers bypassing these paths are not intercepted. No schema migration or production backfill is included. The frontend reader supports existing rows immediately after frontend deployment, without waiting for a backfill.

### Current evidence and verification

A fresh read-only aggregate found **2,782** production `instagram_analysis` rows: **1,430** with normalized cards, **1,003** with galleries and **31** with string summaries (overlapping groups). This supplements the original 30-source-sample and five-full-lead review below.

- Frontend: 86 focused checks passed (12 new Instagram cases + 74 existing issuer/link/flattening cases); TypeScript passed. Focused lint: no errors; existing warnings plus the deliberate native image fallback warning.
- Backend: 45 focused checks passed; paid/live integration cases excluded. Includes the shared writer's actual RPC payload, identity rejection, shortcode/image deduplication, profile-only capability state and stable repeated normalization.
- Ravine, Mievè and Dragon Alley saved payloads were normalized twice: identical cards and normalization timestamps on the second pass.
- Actual Instagram components: four before/after pairs plus an expanded rich case; 20 expanded viewport checks at 320/480/768/1024/1440px, no overflow or browser script errors.
- Design proposal: 13 refreshed images and 30 expanded checks across six widths; measured desktop geometry remains 448/406px.
- **22 images total.** The nine `instagram-*` images render actual baseline/current components in an isolated panel shell. Handle-only is a labeled fixture; other Instagram examples use saved September 9 sample payloads. Profile attribution is not reverified. The original five before/after pairs reconstruct baseline text / proposed layouts, and the three overview/permit-detail images are prototypes. These are local captures, not deployed screenshots.


## Revision 3: actual desktop panel width

The previous prototype stretched the detail panel to approximately 790px at its desktop capture width. The application uses `md:w-full md:max-w-md`: 448px from 768px upward. `EvidenceFeed` adds 20px horizontal gutters, leaving 406px after the panel borders. The timeline uses separate 16px gutters; it is not a reason to widen evidence cards.

The revised prototype fixes the desktop panel at 448px and the evidence content at 406px. It removes the nested evidence-card border and padding, keeps content aligned to one inset, reduces header spacing, and aligns the permit disclosure and source action in one row. Relevant facts remain inline when they fit; long scope and filing contacts wrap naturally in the disclosure. Below 768px the panel uses the available width with 8px outer insets.

All 13 images were captured again, including a new expanded permit view. Browser measurements verify 448px panel / 406px content at 768, 1024 and 1440px viewports. All five expanded before/after comparisons pass at six widths (320, 480, 767, 768, 1024, 1440): 30 cases, no horizontal overflow or script errors. Desktop overview is a focused prototype composition, not an authenticated production screenshot or a full map recreation.

This revision changes the design artifact and screenshots only; the implemented issuer/link/number fixes from revision 2 remain unchanged. The redesign is still a prototype, not a deployed application change.

## Revision 2: selective evidence and jurisdiction-safe links

**Implemented application changes:**

- Alcohol-license URLs come from stored source URLs only. A numeric permit/license ID never creates a California ABC link, including when the state is unknown.
- Preserve state, jurisdiction, agency, portal and source URL when flattening bundled licenses. Reject recognizable cross-state government URLs in both primary and fallback link resolution. All 50 states and DC are covered by the jurisdiction metadata mapping; shared-vendor URLs retain their stored tenant-specific path.
- Keep California labels/icons only with California metadata; use the actual stored agency or neutral alcohol-licensing label otherwise.
- Record numbers are plain selectable text. Removed their clipboard button and generic MyLicense search action. Known dead/session-bound links remain omitted.
- Retain stored HTTP(S) source links; no invented per-state record templates. This validates URL structure and jurisdiction, not the current availability of every external agency portal.

**Revised design prototype:** compact lead rows, smaller header, distinct evidence container, one primary event date, a short relevant summary and at most two useful facts. Full scope, application history, filing roles, ancillary dates and administrative identifiers stay in named disclosures. Screenshots now show the concise default, rather than opening every field. A parent record URL is inherited only for a single-license bundle, so several licenses cannot accidentally share one record link. Compare mode and disclosures remain interactive.

**Validation:** 74 focused link/Indiana/flattening checks passed, including number-only cases for all 50 states and DC. TypeScript typecheck passed. All 30 sampled component renders completed; three actual Colorado samples retain their Colorado dataset URL and contain neither a California URL/label nor a copy-number control. Revised prototype passed 20 expanded comparison checks at 320/480/736/1120px; all 12 screenshots were refreshed. External source availability and deployed customer behavior have not been verified.

## Evidence and limits

- Live Supabase project: `ophczyptgannnsfpiylm`. Read-only schema, index, function, aggregate and example queries.
- Frontend: freshly fetched `origin/main`, `fae09ce98d5258978693d250ffc78a33bf0da138`. Separate david-owned checkout: `/home/david/evidence-ux-review-20260909`, branch `review/evidence-ux-20260909`.
- Executed the actual `mergeEvidenceRows`, `normalizeRestaurantRow`, `buildEvidenceFeed`, `RestaurantTimeline` and `EvidenceFeed` on 30 recent evidence samples across 10 source families, then on 5 complete lead rows with their 17 evidence rows. React server rendering completed for all examples.
- `next/*` and `server-only` were stubbed for this local rendering harness. This verifies component text and data flow, not the application browser layout, image behavior, authentication, deployed frontend SHA, or a customer's account-specific visibility. The before views are reconstructions of this output, not production screenshots. The standalone prototype was subsequently captured in 12 screenshots and checked across all five expanded comparisons at 320, 480, 736 and 1120px: no horizontal overflow or browser script errors.
- The 5 full-lead checks cover permits, business licenses, social posts, entity filings, and a license identity mismatch. The samples are purposeful, not a prevalence estimate for missing fields. Photo joins and the full contacts/header UI were inspected in code rather than reproduced with authenticated browser state.
- The legacy canonical frontend checkout has unrelated dirty work and is older; it was preserved. Backend writer code was read from the canonical checkout as implementation context, not asserted to be the installed runtime. The database RPC definition was checked live.

The local audit retained raw inputs and component-render outputs outside this PR. This PR includes only the review, selected examples, interactive prototype, and screenshots. Open `prototype.html` locally to explore all five examples. Screenshots capture the prototype; before views reconstruct the audited main-branch output.

## Storage: what exists today

| Layer | Stored content | Display role |
|---|---|---|
| `restaurants` | Canonical identity/location columns, contact JSON, analysis and opening-estimate JSON, derived signals | Working lead record |
| `restaurants_prod` | Published lead record plus `display_eligible`, eligibility reason/time, latest official filing date | List, map, detail identity; frontend hydration requires eligibility |
| `restaurant_evidence` | One row per `(restaurant_id, source)`, raw JSON, collection/material-change timestamps, event metadata | Working source snapshot |
| `restaurant_evidence_prod` | Published source snapshots, raw JSON and event metadata | Customer evidence source |
| `lead_photos` | Separate photo assets and source/post references | Detail photo hero and social pairing |

Both evidence tables enforce a UNIQUE `(restaurant_id, source)` index. A row is a **source snapshot**, not necessarily one permit, article or post. Multiple items live inside its JSON arrays.

The live `upsert_evidence_if_changed` RPC locks the existing row and replaces `raw_data` with the supplied payload. It updates `collected_at` on observation and `updated_at` only when JSON differs. It does not itself union old and new items or maintain an observation history. Source-specific writers may preserve data before calling it. A thinner subsequent payload can therefore replace richer data unless its caller handles that explicitly; this is a contract risk, not a proven historical-loss count.

Working evidence has top-level `source_key`, `signal_class`, `trust`, and `actor` columns that the production evidence table lacks. Production still has `department`, `event_date`, `event_type`, `event_date_source_field`, `event_date_certainty`, `event_date_inferred_from`, `taxonomy_version`, `identity_keys`, and `place_ids`.

Current `EVIDENCE_DETAIL_SELECT` fetches ID, lead ID, source, raw JSON, collection time, event date/type/certainty. It omits the other event-provenance fields above. The recent `_evidence_record` adapter preserves row context and avoids assigning bundle-level dates to every child. Keep this work and extend it; the problem is not a total absence of normalization.

Raw JSON remains appropriate for variable source responses. Add a typed projection for product-facing fields rather than replacing all raw payloads with a rigid universal table. Supabase documents both this use of JSONB and its tradeoff against relational structure; JSON Schema validation is also available. [Supabase JSON documentation](https://supabase.com/docs/guides/database/json)

## Measured shapes and redundancy

Snapshot counts may change as ingestion runs. Queries were independent reads, not one transaction-wide snapshot.

| Scope / measure | Count |
|---|---:|
| All production evidence rows | 37,874 |
| Distinct source strings, all production evidence | 331 |
| Production evidence rows with an event date | 15,065 |
| Rows with an event-date source field | 15,017 |
| Rows with an inferred-from field | 451 |
| Display-eligible lead rows | 8,560 |
| Non-revoked evidence attached to eligible leads | 30,269 |
| Distinct sources within that eligible evidence scope | 304 |
| Duplicate `(lead, source)` groups in eligible evidence | 0 |
| Exact duplicate full raw payloads within `(lead, source)` | 0 |
| Exact repeated children in six inspected array types | 131 |
| Bundles containing those exact repeated children | 45 |
| Shared URL groups across sources in a limited URL scan | 322 across 320 leads |

The 131 repeated children comprise 9 repeats in 8 `licenses[]` bundles and 122 repeats in 37 `license_rows[]` bundles. Exact-child repeats were zero in the inspected top-level `permits`, `articles`, `inspections` and `records` arrays. This is not a recursive semantic deduplication count. Some repeated children already disappear through the current rendered-fingerprint fallback.

The URL scan inspected top-level `url`, `source_url`, `article_url`, `website_url` and `record.url`; it lowercased strings and removed fragments/trailing slashes for candidate discovery. These are **candidates**, not safe merges: one agency dataset URL can identify many different records. Do not reuse lowercasing of entire URLs as a production canonicalization rule.

All production `raw_data` values were objects except 9 JSON strings. In eligible evidence, overlapping shape counts were: `normalized` 2,775; `record` 2,413; `recon` 2,291; `licenses` 1,778; `source_events` 1,475; `extraction` 1,344; `website_scrape` 811; `articles` 754; `permits` 698; `primary_permit` 24; `raw_abc_row` 21. A row can occur in several categories.

## What the current UI drops or repeats

| Real example | Current output from main | Proposed presentation |
|---|---|---|
| L'Artusi, permit `M01442684-I1` | `Permit / Aug 27, 2026 / Building Department` | Interior alteration; record ID; $510,000 initial cost; 4,000 sq ft; concise scope; filed Aug 27, approved Aug 31, first permit Sep 2. Expand for full scope, applicant, owner, representative and provenance. |
| Fresh Stop Market, license `3086423` | Timeline date and ID; a second entity-oriented rendering of the same DB row shows legal name, opaque `AAI`, expiry | One food-establishment license record; application May 26, requirements complete Jun 4, issued/effective Aug 10. Entity, account, expiry and original status code expand underneath. Category/activity are no longer missing. |
| The Ravine Club, Instagram reel `Db90BUsRZkX` | Operator label and handle; saved string summary absent from this evidence component | Show the saved Fall 2026 / Echo Park / sports bar summary. Mark it as extracted summary, not a verbatim caption. Post date is unknown; collection date stays provenance. Other sections already mention the opening, so this is a component-level omission. |
| Come Around, SOS document `202565817339` | Entity, active status, principal address; `filed`, `document_number`, officer roles absent from this evidence component | Filed Feb 15, 2025; document number; Saejeong Ha with main role. Expand remaining filing roles and label the Anaheim principal address distinctly from the Brea storefront. |
| Postcard Pizza, license `03-22452` | Issued/class/address; no licensee or different trading name shown | Explicit relationship-unconfirmed state: license names TASTE AND SAVOR WINE BAR / FTCW LLC. Nov 12 is expiration, not opening or issue. Do not count as confirmed license proof for Postcard until resolved. |

Relevant raw paths for the permit are `record.job_filing_number`, `record.initial_cost`, `record.total_construction_floor_area`, `record.job_description`, `record.filing_status`, `record.approved_date`, `record.first_permit_date`, and applicant/owner/representative fields. The envelope is already unwrapped. The data survives normalization but the timeline extractor does not read these aliases, and the richer permit card is filtered out of Evidence.

The Postcard payload has `name_match:false` and `address_match:true`. Its top-level `source_event_date` equals `expiration`, with no event type; its child license lacks the parent licensee/expiry context consumed by the relevant card. This is a material identity/date issue. The prototype reveals the disagreement and does not decide whether it is a predecessor, transfer, or unrelated record.

Additional sampled concerns:

- Dragon Alley renders `@unknown` as an operator handle. Treat placeholder handles as absent; show an unattributed post only if the post is otherwise relevant. Never generate a profile link to `/unknown/`.
- Fresh Stop's complete record has contradictory analysis and an Instagram account that its own risk notes say does not match. The brief alleges a health inspection while the opening analysis disputes it. Fix field-level source resolution; a more polished card must not amplify that account or contradiction.
- The Ravine Club's pending ABC card also contains an `issued Mar 17, 2026` line. Use one date/type resolver shared by timeline and card, with pending/issued semantics tested together.
- A sampled web-presence card surfaces an unrelated font vendor's email alongside the venue's email. Relevance and contact-role filtering must precede display. A raw-string “show every field” renderer would make this worse.
- L'Artusi's permit contains `city: Brooklyn` / `zip:11228` alongside `borough:Manhattan`, site coordinates and `postcode:10020`. Use typed site vs applicant/representative addresses; do not merge address components by whichever alias is first.

## Shared causes and repair seams

1. **Two independent record representations.** `RestaurantTimeline` and `EvidenceFeed` interpret raw payloads separately. `isTimelineEventCard` removes recognized permit/license types even if the timeline's projection is incomplete. Some identity cards still appear alongside the timeline. Use one normalized record with expandable body and optional milestone navigation.
2. **Source-specific aliases and hard caps.** SOS does not read `filed`/`document_number` in the relevant path. Social legacy paths expect structured summaries. Several paths `slice` licenses, permits, social cards, quotes or facts without an expansion route. Limit visible presentation, not the underlying normalized result.
3. **Partial deduplication.** URL-only dropping is intentionally narrow; fallback regulatory fingerprints operate inside a source key and compare rendered fields. They cannot serve as stable record identity across raw shapes. Facts omitted from a fingerprint must not disappear during a future richer render.
4. **Partial provenance.** Fetch date-source and inference fields, preserve each child record's provenance, and distinguish issued/filed/approved/hearing/effective/expiry/published/observed. Preserve month, season and unknown precision. Never let a recent scrape make an old filing look new.
5. **Storage writes replace snapshots.** First introduce a compatible read projection. Before persistent cleanup, decide which sources are complete snapshots versus incremental updates, and preserve historical events and evidence references accordingly. A universal shallow merge would retain stale facts; a universal replacement loses incremental history.

Current code entry points:

- [Evidence row select and metadata](../../frontend/src/lib/evidence-record.ts)
- [Hydration, envelope merge and URL-only dedupe](../../frontend/src/lib/restaurant-evidence-server.ts)
- [Envelope allowlist](../../frontend/src/lib/evidence-envelope.ts), [child-array flattening](../../frontend/src/lib/evidence-flatten.ts)
- [Evidence rendering, filtering and caps](../../frontend/src/components/detail-panel/EvidenceFeed.tsx)
- [Timeline extraction and rendering](../../frontend/src/components/RestaurantTimeline.tsx)
- [Bucket aliases](../../frontend/src/components/detail-panel/evidenceSourceBuckets.ts), [separate bucket timeline](../../frontend/src/components/detail-panel/evidenceTimeline.ts)
- [Left card](../../frontend/src/components/RestaurantCardCompact.tsx), [detail layout](../../frontend/src/components/RestaurantDetailPanel.tsx), [lead columns](../../frontend/src/lib/restaurant-db.ts)

## Proposed normalized contract

Keep raw JSON immutable for this rollout. Derive a versioned model at the API boundary first; persist a rebuildable projection only once its semantics are established. Extend existing source-bucket and social adapters instead of adding another independent parser.

```ts
type EvidenceItem = {
  id: string;                  // stable record identity, not array position
  kind: 'permit' | 'license' | 'entity' | 'inspection' |
        'planning' | 'article' | 'social_post' | 'web_listing';
  issuer: { name: string; jurisdiction?: string };
  subject: { name?: string; entityName?: string; siteAddress?: string;
             relationship: 'matched' | 'unconfirmed' | 'conflicting' };
  identifiers: { scheme: string; value: string }[];
  title: string;
  summary?: { text: string; kind: 'source_excerpt' | 'extracted_summary' };
  status?: { label: string; raw: string };
  facts: { key: string; label: string; value: string | number;
           unit?: string; role?: string; evidenceRefs: string[] }[];
  events: { type: string; value: string; precision: 'day' | 'month' | 'season';
            certainty: 'explicit' | 'inferred'; sourcePath: string }[];
  sources: { rowId: string; source: string; itemPath: string;
             recordUrl?: string; datasetUrl?: string;
             observedAt?: string; changedAt?: string }[];
  relatedItemIds: string[];
};
```

Allow optional dates and incomplete records; unknown is not zero, false, or an invented day. Facts retain units and roles: occupancy is not automatically seats; permit applicant is not restaurant owner; entity principal address is not storefront; publisher date is not opening date. Source-class trust and verified lead relationship are separate concepts.

Normalize strings/objects/arrays with source-family adapters, retaining original payload and JSON pointer. Whitelist business-relevant fields, with a field coverage manifest that classifies every supported path as visible, expandable, intentionally internal, conflicting or unmapped. Unknown shapes should create an audit signal; never dump arbitrary JSON or silently imply a complete card.

## Deduplication rules

| Situation | Rule |
|---|---|
| Identical child repeated in one bundle | Collapse in projection; retain original row/path references and count. |
| Same permit/license via two ingest sources | Group by matched lead + issuer/jurisdiction + identifier scheme/value. Preserve distinct events and disagreeing facts. |
| Same public article or social post | Use canonical article URL or platform post ID. Preserve caption, summary, media, and provenance. |
| Same agency homepage/dataset URL | Never dedupe solely by URL. Require record identity. |
| Different stories about the same opening | Keep separate publications; group under one opening claim without pretending syndication is independent corroboration. |
| Same name/address, different record IDs | Keep separate. Possible relation is not duplication. |
| Same license, newer status | One license with history; choose current status by authoritative event semantics, not scrape timestamp. |
| Conflicting entity or site | Do not merge or count as confirmed supporting evidence; expose the unresolved relationship. |

Canonicalize URL host casing and known tracking parameters only. Preserve case-sensitive paths and record-bearing query parameters, including IDs. Avoid text-similarity-only merges. An identical derived summary is not proof that underlying sources are identical.

Customer counts must distinguish **records**, **events**, and **independent sources**. One license shown in a timeline and entity card is one record, not two sources. The left card should derive its evidence summary from the same projection as the right panel, including during hydration.

## Proposed UI

**Left card:** 16px semibold name, 12–13px location, one quiet lifecycle badge, one sentence explaining the strongest relevant recent evidence, and up to two useful facts. Keep one primary authorized contact/action when available. Replace the combination of several chips, signal-icon strip and generic signal count with an understandable evidence line; secondary categories can expand into the detail panel. No unsupported numerical confidence score. Allow a two-line name and wrapping metadata rather than truncating every field.

**Right panel:** match the existing 448px outer width (`md:max-w-md`, 28rem) from the 768px breakpoint. With the existing 20px evidence gutters and 1px outer borders, the evidence content is 406px wide. Preserve the existing responsive sheet behavior below 768px. Do not widen the detail panel just to fit the prototype. Header: name, location, opening window with its basis, and saved/pipeline controls. Brief: concise factual summary with expandable rationale. Contacts: distinct section with role and source, preserving current access controls. Evidence: one stack of records with section anchors for official records, press/social and web presence. Retain timeline as navigation/milestone emphasis that opens the same record, not a second independently parsed account of it.

**Evidence record:** source/issuer byline → action or finding headline → 1–2 sentence summary → 2–3 useful facts → typed date line → “Details” disclosure → source link. Show fewer facts by default on narrower cards, but keep all relevant facts reachable. Name the disclosure (“Scope & project team”, “Application history”, “Caption & source”), not a generic “More”. Never wrap a disclosure button inside an outbound anchor.

**Spacing and typography:** retain the existing product's restrained green/neutral character. Prototype uses Manrope headings and DM Sans text. A practical production option is the existing brand font with the same hierarchy. Use a 4px spacing scale; keep the panel’s existing 20px evidence gutters, with no second layer of card padding. Use 16px between evidence records, 8px from issuer to headline or summary, 3–4px from headline to date, and 12px before the disclosure divider. Use 13–14px body with 1.5–1.65 leading, 12px metadata and 16–17px record headings. Avoid essential 9.5–10.5px text, fading old evidence into unreadability, all-caps fact labels and badges on every datum. Date recency is secondary to a visible typed date.

**Progressive disclosure:** complete records remain in the model. Initially show 3–5 records per section with a labeled “Show all N records”; keep unique IDs and expansion state stable. Additional facts and full source text remain in each disclosure. Do not turn source caps into missing records. Let content determine height; use single-column facts when the panel is narrow. Keyboard, touch and focus access must not depend on hover.

| Component family | Always visible when relevant | Expanded |
|---|---|---|
| Permit / planning | Record ID, work/status, cost/area, primary milestone, issuer | Full scope, all milestones, project team with roles, conditions, record links |
| License / inspection | Class, status, site relationship, issued/inspection date | Application/effective/expiry history, licensee, agency code, inspection findings |
| Entity filing | Legal name, registration ID, filed date, status | Officers/roles, agent, principal vs venue address |
| Press | Publisher, headline, publication date, relevant summary | Excerpt, mentioned people with attributed roles, original URL and linked opening claim |
| Social | Account/relationship, relevant caption or labeled summary, opening signal | Full stored caption, source post, gallery, post date vs collected date; no placeholder account |
| Web listing | Verified website or listing, relevant operational facts | Hours, category, ordering links, last observed date; contacts appear once with provenance |
| Incomplete / conflicting | What is known and material uncertainty | Original differing names/addresses/dates and source; no empty rows or fake certainty |

Not every saved field belongs on a customer card. Keep model/provider names, cost, retrieval counts, raw confidence numbers, gate prompts and internal notes out of normal evidence. Useful provenance stays expandable. Do not display a license holder as an outreach owner, or show an unverified account because a row happens to exist.

## Suggested implementation order and acceptance criteria

1. **Normalize and prove field coverage.** Add missing aliases and source-specific dates, preserve complete provenance, build fixtures from the identified real cases. Resolve applicant/site fields and pending-vs-issued labeling. No DB cleanup is needed to recover most demonstrated missing fields.
2. **Unify the presentation model.** Have list summary, timeline navigation and detail records consume it. Remove duplicate renderings and replace silent caps with disclosures. Roll out the proposed spacing/typography with this model.
3. **Deduplicate the read projection.** Collapse exact repeats and confidently identical records; retain every distinct fact/event/source reference. Produce a dry-run report with merged, retained, ambiguous and conflicting counts before considering persistent mutation.
4. **Harden writes and optionally persist normalized items.** Validate versioned normalized output; define complete-snapshot vs incremental behavior per source. If needed, add a sidecar item/observation store rather than overloading source names or deleting raw history. Preserve eligibility, revocation and access rules in any new read path.

Acceptance: L'Artusi's ID/cost/area/scope and dates are accessible; Fresh Stop renders one license with entity facts and all milestones; Ravine summary survives without being labeled verbatim; Come Around shows filing date/ID and address roles; Postcard's mismatch never becomes confirmed license proof; pending ABC never says issued. Add cases with more than five posts, multiple licenses, no dates/URLs, long text, repeated child arrays, conflicting statuses, and unknown shapes.

Run normalizer/semantic regression checks and a representative rendered-text contract, then browser checks at 320px, panel width, and desktop: wrapping, expanded content, keyboard/touch controls, no horizontal overflow, loading/error parity, and preserved contact access. Recheck an authenticated deployed build only after deployment; local rendering does not establish customer-visible success.

**Decisions for the next step:** the proposed UI can ship as a compatible frontend projection first. Persistent normalization/backfill is a separate later change after reviewing a dry-run. The substantive product choice is whether relationship-conflicting records stay collapsed under “Needs review” or move entirely to an internal review surface; either way they should not inflate customer signal counts. My recommendation is an explicit compact warning only when the disagreement affects the visible lead, with raw diagnostics internal.

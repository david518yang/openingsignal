# Evidence consolidation and saved-format coverage

The panel consolidates repeated Instagram posts, website/profile links, and filing cards without deleting stored evidence.

## Before and after

The same **synthetic fixture** is rendered against main at `2b6df8b` and this branch. These are component/browser checks, not authenticated production verification. Website domains use reserved `.example` names.

| Before | After |
| --- | --- |
| ![Repeated Instagram and filing components](before-mobile.png) | ![Consolidated Instagram, timeline details, and web sources](after-mobile.png) |

[Expanded details](after-expanded.png) retain additional posts, alternate observations, filing facts, and website technology details.

## Saved-format compatibility

| Saved form or redundancy | Result |
| --- | --- |
| Plain objects, arrays, nested arrays, JSON strings | Read as individual records before presentation. |
| Saved rows containing `raw_data` | Unwrap content while retaining source and collection metadata. |
| `record`, `recon`, `website_scrape`, `raw_abc_row`, `primary_permit`, `business_registration` | Reuse the allowlisted envelope reader, including nested known wrappers. |
| Legacy Instagram handle/profile, account metadata, string/structured summary, coverage/source posts, gallery, opening post | Reuse and extend the existing compatibility reader. A handle does not imply collected profile data, completed analysis, or operator ownership. |
| `normalized.cards[]` alongside legacy records | Both formats survive; normalized media does not suppress all legacy entries in the array. |
| Normalized Instagram batches containing multiple handles | Preserve every account. Parent profile/analysis belongs only to its stated account. |
| Community feed plus analysis for the same account/post | One account model with deduplicated posts and complementary details. |
| Instagram `/p/AbC`, `/reel/AbC`, `/reels/AbC`, `/tv/AbC`; mobile/www hosts; tracking parameters | One canonical post identity. Shortcode case remains significant. |
| Different captions or observations for one post | Alternate text stays accessible under “More posts & details”. |
| Saved Instagram image aliases and lead photos | Existing exact-post matching remains; no positional photo matching in the consolidated Instagram reader. |
| Website records, research versions, resolved web-presence URLs, nested official website, URL-valued `has_website` | One web/social section with unique destination links. |
| Keyed socials, social arrays, `claude_analysis.accounts_found`, flat `social_urls_found`, resolved Instagram pick | Consolidated social links. |
| HTTP/HTTPS, www, trailing slash, tracking-only URL differences | One destination group; distinct paths, query IDs, hash routes, and post IDs stay distinct. |
| Repeated dated filings | One expandable “Timeline details” section. Undated records remain visible. |
| Duplicate rendered timeline event | Remove only when label, date, detail, note, status, and destination agree. |
| Revoked or rejected Instagram payload | Excluded, including within known envelopes. |

Compatibility is structural, not a claim to understand every future schema. Unknown nested keys are not guessed or hoisted. Candidate matches and `lead_context` are not promoted into facts. Existing generic fallback remains for sources without a dedicated renderer, and existing source/privacy filters remain. No database changes are included.

## Verification

- `npm run test:evidence-consolidation`: 23 passing normalization and rendered-component tests.
- Extended evidence, Instagram, URL, timeline, envelope, and revocation selection: 222 passing tests.
- Browser fixture checked at 390px and 1280px; disclosures work and the mobile layout has no horizontal overflow.
- Targeted lint: no errors.
- Full typecheck: five errors in `src/lib/__tests__/restaurant-pins.test.ts`. The unchanged base produces identical diagnostics; this change adds no type errors.

Fixture: `test/fixtures/evidence-consolidation.ts`. Production deployment and authenticated customer verification are not part of this PR.

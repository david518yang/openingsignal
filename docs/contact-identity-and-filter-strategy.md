# Contact identity, ownership evidence, and filters

The frontend uses normalized contact summaries, a single Has Contact quick filter, and per-person role/source presentation. It does not scrape new people, certify historical records, mutate production contacts, or unlock paid enrichment. The strategy below is the contract for subsequent backend discovery and reconciliation.

## Product contract

Quick select has one **Has Contact** button on desktop and mobile. It includes a lead when a phone number OR email address is recorded at the business or person level, from any source. A name alone, ownership evidence alone, or an available enrichment action does not qualify. The button combines with other active filters using AND and Clear resets it. Map pins use the same filtered lead IDs.

The previous multi-option Contacts dropdown and its counts are removed. Ownership and filing provenance remain available in the contact summaries and per-person source display, without separate quick-select options. Existing enrichment access controls remain authoritative; this change does not expose private provider results in the shared list.

## Discovery order

1. **Identify the exact location and legal entity.** Start with the customer-visible lead, DBA, street/suite, license number, and entity ID. Match entity-to-location explicitly; matching only a business name, city, or person is insufficient. Prioritize paying customers' territories.
2. **Read location-specific official records.** Local business/FBN licenses, alcohol applications/licenses, and restaurant licensing records can identify the operating entity or a person in a specific role. Store the exact field and role rather than renaming every licensee or applicant “owner.” Resolve the operating entity to the corporate registry only with the location/entity bridge preserved.
3. **Read corporate records.** Preserve managers, members, officers, organizers, signatories, and agents as those roles. Review amendments and the latest relevant statement, not only the first filing. A member/managing-member is retained as a named filing contact; this conservative filter requires an explicit ownership claim rather than translating ambiguous registry fields to owner.
4. **Find independent ownership evidence.** Use the restaurant's own about/team/location page, a first-party opening announcement, or local reporting that explicitly names the owner at this location. A founder, chef, franchise executive, landlord, or property owner is not automatically the operating owner of this location. Search and directories provide candidates; the underlying page provides proof.
5. **Enrich channels after identity is established.** Attach phones/emails to the correct person or organization and retain their own source, verification result, and access restrictions. A business number is not a direct owner number. An enrichment provider result must not overwrite a filing role or become proof of ownership.

Official reference points, checked September 22, 2026:

- [California SOS FAQ](https://www.sos.ca.gov/business-programs/business-entities/faqs) describes the registry's officers, directors, managers, members, partners, and service-of-process agents.
- [California SOS service of process](https://www.sos.ca.gov/business-programs/business-entities/service-process) explains where the listed agent can be found. That designation is kept distinct from ownership.
- [California ABC license lookup](https://www.abc.ca.gov/licensing/license-lookup/licensee-name/) covers applicants and licensed individuals/businesses. Retain the record's role and license/location identity.
- [Florida restaurant public records](https://www2.myfloridalicense.com/hotels-restaurants/public-records/) documents location/license identifiers. Use the [license search](https://www.myfloridalicense.com/wl11.asp?brd=HSearch&mode=1) to inspect a specific record rather than treating a search portal URL as the person's proof.

## Unified evidence model

The existing person normalizer now preserves `role_evidence`: each claim has `roles`, `sources` (label and URL), `source_kind` (filing/web/unknown), and `status`. Construct these claims **before** deduplication and keep them through list API → card → detail normalization. A source must be attached to that claim, not inherited from another same-name record or a phone/email. Existing empty claim arrays remain empty through normalization. Only recorded source identifiers classify legacy claims; a mixed web/filing identifier remains unknown.

Example: Maya's website record says Owner; her registry record says Agent for Service of Process. Merge the person for display, retain both claims, qualify Owner identified and Named contact in filing, and do not qualify Owner identified in filing. Sources are displayed beside their specific roles in the person card. Phone/email sources stay separate.

For future backend writes, extend each evidence record with exact quote/field, source record ID, entity ID, location ID, observed/retrieved date, effective date, and acceptance/rejection reason. Persist source evidence through the existing canonical evidence/contact and guarded mirror paths. Never derive “owner” solely from a source category, matching surname, registered address, registered agent, or model confidence score.

A linked source record is necessary but is not independently verified by this frontend. Bare source slugs, unlinked records, and homepage-only URLs do not qualify an owner. Legacy source/role associations already flattened upstream cannot be recovered with certainty: reconcile them from original evidence, and preserve unknowns rather than inventing a connection. Held people remain excluded by the existing normalizer. Organizations remain organizations.

## Reliability and rollout gates

- Reconcile source → canonical person/claim → production projection → authenticated detail panel. Never call a record repaired solely because the frontend can infer a label.
- Review conflicting/current-versus-former ownership claims before accepting them; keep both evidence records and mark superseded or conflicting claims. Recheck stale records when the entity/license/location changes.
- Measure each filter within entitled customer territories, with overlap between filing/web owners, filing-only contacts, and channel availability. Use unique lead counts, not number of person rows. Do not interpret the earlier broad owner/member count as verified ownership coverage.
- Before a backend backfill, manually review up to 30 qualifying leads per source family/territory (all when fewer), plus excluded edge cases. Require exact location and role support for every published claim; any agent-as-owner error blocks that batch. Track unlinked, conflicting, other-location, and organization-only exclusions separately.
- Verify list, map, detail, clear, pagination, and saved-enrichment access under the customer's actual account before calling the change customer-verified. This PR's local tests are not production or authenticated verification.

## Validation

From `frontend`: `npm ci --ignore-scripts`, `npm run typecheck`, `node --import tsx --test 'src/**/*.test.ts'`, and `npm run build` with the normal build environment. Regression tests cover source/role boundaries through repeated normalization, agent/member exclusions, held records, source-less owners, non-person names, scalar/nested channels, and web contacts surviving broader filters.

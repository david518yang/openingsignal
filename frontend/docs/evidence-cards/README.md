# Bucketed evidence cards

Every screenshot below is rendered from a real `restaurant_evidence_prod`
payload through `/evidence-gallery`. Regenerate the underlying examples with:

```bash
SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... \
  node scripts/build-evidence-gallery.mjs
```

Before this change, every source shown here rendered **nothing** — `buildEvidenceFeed`
had a hand-written card for 31 evidence keys and prod carries 1,094 distinct public
source strings on customer-visible leads.

Records render as a **filing ledger on a shared time rail**, not as a stack of cards.
Chronology is the structure, because "what moved, and how recently" is the question a
rep is actually scanning for.

The rail mark is the only graphic element, and it carries three channels at once:

| Channel | Meaning |
|---|---|
| Fill | Trust tier — solid = government filing, ring = corroborated third party, hollow = derived. Mirrors `agent/evidence_trust.py`. |
| Accent | Green marks a completed milestone (issued / approved / active) — the buy signal. |
| Opacity | Recency. A column of dark marks reads as an active lead; a faded one reads as stale. |

Rows are titled by **department fused with status** — "Building permit issued" — so the
status never repeats as a separate chip, and the **record number is the portal link**, so
the issuing agency is named once (on hover) rather than in a title, a meta line and a
link. Nothing on a row is said twice.

---

## Building permit — Nashville trade permits

Department title, applicant, work scope, and a portal link naming the issuer. The date
comes from ArcGIS `Date_Issued`, an epoch-millis integer that previously rendered
"Invalid Date".

![Nashville trade permits](card-nashville_trade_permits.png)

## Food plan check — Santa Clara County

The largest single cluster of leads that used to render an empty evidence feed. By
`agent/evidence_ontology.py` this is the strongest pre-open signal we collect.

Note the `Inactive` badge is neutral grey. `StatusBadge` used to match substrings, so
"Inactive" contained "active" and rendered green — telling the reader a dead record was
a good one.

![Health plan check](card-health_plan_check.png)

## Food plan check — LA County DPH

Same bucket, different portal and a completely different payload shape. No per-record
URL exists, so the portal is named in plain text instead of linked.

![LA County DPH food plan check](card-la_county_dph_food_plan_check.png)

## Health permit — Ventura County EH

Status, permit type, address, work scope, portal link.

![Ventura County EH](card-ventura_county_eh.png)

## Alcohol license — TABC Accela

A sparse record: name, address, portal. No dead space where the missing fields would
have been.

![TABC Accela applications](card-tabc_accela_applications.png)

## Alcohol license — Nashville beer permits

Same bucket, licensee and issue date present.

![Nashville beer permit locations](card-nashville_beer_permit_locations.png)

## Economic development — SF storefront grant

A city paying an operator to open at an address. High-intent, and previously invisible.

![Official grant award](card-official_grant_award.png)

## Business license — Bellflower PrimeWeb

One of ~19 per-city HdL/PrimeWeb portals that all collapse into one bucket.

![Bellflower PrimeWeb](card-bellflower_primeweb.png)

## Business registration — state business filings

![Business filings](card-business_filings.png)

## Planning

![Planning](card-planning.png)

## Leasing directory — Irvine Company retail

![Irvine Company retail directory](card-irvine_company_retail_directory.png)

## Press — Substack

![Substack](card-substack.png)

## Public record

![Public records](card-public_records.png)

---

## Full regulatory group

Dense and sparse cards side by side, to check vertical rhythm. `RegulatoryEvidenceCard`
uses one `space-y-1.5` flow instead of per-child `mt-*` margins, so the gap between two
lines no longer depends on which optional fields happen to be present.

![Regulatory group](group-regulatory.png)

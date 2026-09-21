# Contact clarity

The lead list now distinguishes an owner identified in a filing, a named owner, business-only channels, other channels whose role needs checking, and missing direct contact. Color is paired with text. The owner-from-filing label requires a named person with an explicit decision-maker role and their own filing provenance; property owners, registered agents, applicants, contractors, and company-only names do not qualify.

Phone and email roles survive API normalization. Contact detail rows explicitly show unknown roles and missing provenance. HubSpot fallback exports retain per-value roles and source links plus name provenance; only explicitly business channels populate the business's primary fields.

The evidence consolidation from PR169 is included: one Instagram section per account, duplicate post/link consolidation, and expandable filing details.

| Before | After |
| --- | --- |
| Phone/email without type | Explicit role or Contact type unknown |
| Contact found treated as owner quality | Distinct contact labels (the filing-owner quick filter was removed in FM-OS-220; the label stays) |
| CRM value/name only | Value, name, role, source and source URL |
| Contractor phone selected for business | Kept in attributed details; never a business primary |

Actual card renderer, synthetic fixture at 390px; no horizontal overflow:

![Contact states](mobile.png)

Automated validation covers unknown contacts, contractor/property-owner exclusions, separate-record source contamination, entity-only names, and CRM source preservation. This is renderer verification, not an authenticated customer-account test.

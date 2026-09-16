# HubSpot contact field export

The local Next.js export writes the primary email and phone into the Contact's
standard `email` and `phone` fields and the official website into `website` on
both the Contact and Company. It retains all normalized channels in four
multiline Contact properties:

| Property | Contents |
| --- | --- |
| `openingsignal_emails` | All emails, with person labels when known |
| `openingsignal_phone_numbers` | All phone numbers, with person labels when known |
| `openingsignal_websites` | Resolved official website URLs |
| `openingsignal_instagram_accounts` | Canonical Instagram profile URLs |

Empty values are omitted. Invalid URLs, Instagram posts/reels, search candidates,
and revoked evidence are excluded. The server loads canonical contact columns,
stored Instagram fields, and evidence through the authenticated database client.
It fails if evidence cannot be loaded, rather than completing a partial export.

Before creating/updating CRM records, the integration checks and creates populated
custom properties using HubSpot's [Properties API](https://developers.hubspot.com/docs/api-reference/legacy/crm/properties/guide).
Existing properties must be writable strings. Setup failures leave no pending
export reservation and can be retried after configuration is repaired.

## Rollout

Enable `crm.schemas.contacts.read` and `crm.schemas.contacts.write` on the HubSpot
OAuth app alongside existing scopes; reconnect existing installations to grant
them. No database migration is required. Existing completed export receipts are
still reused; this change does not backfill previously exported records.

When `CRM_BACKEND_URL` or `OPENINGSIGNAL_BACKEND_URL` routes requests upstream,
the backend must also receive its companion field-export change. The backend
exports Company records and separately attributed operator Contacts, so it keeps
all channels on the Company and each person's details on their Contact. It also
requires `crm.schemas.companies.read` and `crm.schemas.companies.write`.

## Verification

From `frontend`:

- `node --import tsx --test src/lib/hubspot/*.test.ts src/lib/salesforce/salesforce.test.ts`
- `node scripts/test-hubspot-lead.cjs`
- `node scripts/test-salesforce-routes.cjs`

These use mocked HubSpot/database boundaries; they do not constitute live portal
verification or deployment.

# Freshworks CRM (Freshsales) export

Freshworks has several products. Deals live in **Freshsales** (Freshworks CRM),
at `https://<org>.myfreshworks.com/crm/sales/`. Freshservice (IT help desk) and
Freshdesk (support) have no deals and cannot take this export.

## Export button creates a deal

Backend PR #2228, frontend PR #323. Freshsales has no OAuth app
flow, so each org connects with a user API key.

**Connect (Settings > CRM integration > Freshworks):**

- Org URL, for example `acme.myfreshworks.com`.
- API key: in Freshworks CRM, profile picture > Profile Settings > API
  Settings. The key acts as that user, so use an admin or integration user.
- The backend checks the key (`GET /api/selector/owners`), stores it encrypted
  in `crm_connections.access_token_encrypted` (org URL in `instance_url`), and
  makes Freshworks the active CRM. No Vercel env is needed.

**Export, per lead:**

1. `POST /api/sales_accounts/upsert` with `unique_identifier: { name }`.
2. `POST /api/contacts/upsert` per person with an email
   (`unique_identifier: { emails }`), linked to the account.
3. `POST /api/deals` with `name`, `amount: 0`, `sales_account_id`,
   `contacts_added_list`, and `expected_close` (pre-open leads only).
4. `POST /api/notes` on the deal with status, opening window, people and
   sources.

The button opens `https://<org>.myfreshworks.com/crm/sales/deals/<id>` in a new
tab. A second export returns the same deal. Auth header:
`Authorization: Token token=<API key>`. Limit: 1000 requests per hour per
account (about 4 per export).

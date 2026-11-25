# Freshworks CRM (Freshsales) export

Freshworks has several products. Deals live in **Freshsales** (Freshworks CRM),
at `https://<org>.myfreshworks.com/crm/sales/`. Freshservice (IT help desk) and
Freshdesk (support) have no deals and cannot take this export.

## Phase 1 (this change): one-lead deal CSV

The lead detail panel shows a **Freshworks** button next to the CRM export
button, for the same users. It downloads one lead as a CSV in Freshsales'
deal-import shape. No Freshworks credentials are needed.

- Route: `POST /api/integrations/freshworks/deal-csv` with `{ "leadId": "<uuid>" }`.
  It loads the lead from `restaurants_prod` under the caller's JWT and plan
  check, the same read as the panel.
- Mapping: `frontend/src/lib/freshworks/deal-csv.ts`. It reuses the HubSpot and
  Salesforce lead mappings, so the people, contact roles and sources match the
  other CRM exports.

### Importing the file in Freshsales

1. Open **Deals**, then **Import deals** (CSV or XLSX, 5 MB max).
2. Upload the file. On the mapping screen, default fields match by header:
   Name, Deal value, Expected close date, Account name, Address, City, State,
   Zipcode, Country, Phone, Website, First name, Last name, Job title, Email,
   Work number, Lead source.
3. Pick **YYYY/MM/DD** as the date format.
4. The OpeningSignal columns need custom deal fields (Admin Settings > Deals >
   Fields), created before the import. Otherwise skip them:
   Operational status, Estimated opening start/end, Restaurant type, Cuisine,
   Instagram, OpeningSignal emails, OpeningSignal phone numbers, OpeningSignal
   websites, OpeningSignal people and sources, OpeningSignal lead ID.
   Use a multi-line text type for the four "OpeningSignal ..." list fields.
5. Freshsales requires Name and Deal value. Deal value exports as `0`; the rep
   sets the real value. Expected close date is the opening window start, set
   only for pre-open leads.

Not yet verified against a live Freshsales account: which account and contact
headers the deal import maps on its own, and whether "Lead source" must match a
picklist value. Test one import and adjust the headers if needed.

## Phase 2: Export button creates a deal

Built in backend PR #2228 and frontend PR #323. Freshsales has no OAuth app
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

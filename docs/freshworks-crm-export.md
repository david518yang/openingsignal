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

## Phase 2 (not built): direct push with an API key

Freshsales has no OAuth app flow for this. Each org connects with a user API key.

**What a customer gives us (Settings > Integrations > Freshworks):**

- Bundle URL, for example `https://acme.myfreshworks.com/crm/sales`
  (Freshsales: profile picture > Profile Settings > API Settings).
- API key from the same tab ("Your API key"). The key acts as that user, so
  use an admin or a dedicated integration user.

**Export flow, per lead:**

1. `POST /api/sales_accounts/upsert` with `unique_identifier: { name }`.
2. `POST /api/contacts/upsert` per person with `unique_identifier: { emails }`,
   linked with `sales_accounts: [{ id, is_primary: true }]`.
3. `POST /api/deals` with `name`, `amount`, `sales_account_id`,
   `contacts_added_list`, `expected_close`, and `custom_field: { cf_... }`.
4. `POST /api/notes` on the deal (`targetable_type: "Deal"`) with the sources.

Auth header: `Authorization: Token token=<API key>`. Check the key with
`GET /api/selector/owners`. Limit: 1000 requests per hour per account.

**Work needed:**

- Supabase migration (prod, David-gated): add `freshsales` to the provider
  checks on `crm_connections`, `crm_exports` and `crm_settings.active_provider`.
  The encrypted key goes in `access_token_encrypted`; the bundle URL in
  `instance_url`.
- Backend (`scripts/lib/crm/`, the live CRM API behind `CRM_BACKEND_URL`):
  a Freshsales client, a key connect/disconnect route, and a `freshsales` branch
  in `export_lead`.
- Frontend: a key-entry card in `CrmIntegrations.tsx`, `freshsales` in
  `CrmProvider`, a logo, and a record URL.

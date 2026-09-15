# FM-OS-194 — FE ↔ Hetzner BE #802 CRM contract

> Historical HubSpot cutover contract. Do not use its Salesforce routing
> instructions after FM-OS-196; the Salesforce cutover is documented in
> `docs/fm-os-196-salesforce-crm-cutover.md`. HubSpot paths remain unchanged.

Canonical routes are **openingsignal_backend PR #802**. This FE does not invent extra unified paths. Salesforce OAuth and Salesforce lead export stay on the existing **Vercel frontend** Salesforce routes. The Hetzner BE refuses a Salesforce-active call to `POST /api/integrations/crm/export` with `salesforce_handled_by_frontend`.

Pilot gate is unchanged: `SALESFORCE_ADMIN_USER_IDS` + `SALESFORCE_PILOT_TEAM_ID`. HubSpot reuses that allowlist. Bearer: `Authorization: Bearer <supabase access_token>`. Same-origin cookies for OAuth browser binding (`os_salesforce_oauth` / `os_hubspot_oauth`).

## Canonical BE #802 routes

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/integrations/crm` | Status for both CRMs + `active` |
| POST | `/api/integrations/crm/active` | Body `{ active: "salesforce" \| "hubspot" \| "none" }` (not `{ provider }`) |
| GET/POST | `/api/integrations/hubspot/connect` | PKCE start + OAuth callback (`code` / `error` query) |
| POST | `/api/integrations/hubspot/disconnect` | |
| PATCH | `/api/integrations/hubspot/settings` | `{ static_list_id }` stub (ignored on export) |
| POST | `/api/integrations/crm/export` | Lead id → HubSpot Company + Contact upsert when `active=hubspot` |

## What this FE calls

| When | Method | Path | Body |
| --- | --- | --- | --- |
| Settings / Export status | GET | `/api/integrations/crm` | team-level; no `?leadId=` |
| Enable / disable CRM | POST | `/api/integrations/crm/active` | `{ "active": "salesforce" \| "hubspot" \| "none" }` |
| HubSpot Connect | GET | `/api/integrations/hubspot/connect` | none → `{ authorizationUrl }` |
| HubSpot OAuth return | GET | `/api/integrations/hubspot/connect` or `/api/integrations/hubspot/callback` | query `code`, `state` (redirect URI may be either; BE #802 uses connect) |
| HubSpot Disconnect | POST | `/api/integrations/hubspot/disconnect` | `{}` |
| HubSpot list stub | PATCH | `/api/integrations/hubspot/settings` | `{ "static_list_id": "<id>" }` |
| Export when `active=hubspot` | POST | `/api/integrations/crm/export` | `{ "leadId" }` (BE also accepts `restaurant_id`) |
| Salesforce Connect | GET | `/api/integrations/salesforce/connect` | none (Vercel FE) |
| Salesforce callback | GET | `/api/integrations/salesforce/callback` | Vercel FE |
| Salesforce Disconnect | POST | `/api/integrations/salesforce/disconnect` | `{}` (Vercel FE) |
| Export when `active=salesforce` | POST | `/api/integrations/salesforce/export` | `{ "leadId" }` only (Vercel FE) |

`GET /api/integrations/crm/status` is **not** a FE call site. Do not send `{ provider }` to set-active.

### GET `/api/integrations/crm`

```json
{
  "salesforce": { "connected": true, "enabled": false },
  "hubspot": { "connected": true, "enabled": true },
  "active": "hubspot"
}
```

`active` is `"salesforce" | "hubspot" | "none"`. Team-level only — no `?leadId=`. Per-lead Salesforce export receipts stay on `GET /api/integrations/salesforce/status?leadId=`. The local Next adapter may also include `featureEnabled`, `canManage`, `requiresReconnect`, and `connection`. The browser normalizes either the slim BE shape or the extended adapter shape.

### POST `/api/integrations/crm/active`

```json
{ "active": "salesforce" }
```

```json
{ "active": "hubspot" }
```

```json
{ "active": "none" }
```

Exactly one CRM may be enabled. `"salesforce"` / `"hubspot"` must already be connected. `"none"` disables export. Response is the same shape as GET `/crm`.

### HubSpot connect / PKCE

`GET` (and `POST`) `/api/integrations/hubspot/connect` with no OAuth query starts Authorization Code + **S256 PKCE** + client secret. Response `{ authorizationUrl }`.

- authorize query includes `state`, `code_challenge`, `code_challenge_method=S256`
- token exchange sends `code_verifier`
- HubSpot authorize host: `https://app.hubspot.com/oauth/authorize`
- HubSpot token: `https://api.hubapi.com/oauth/v1/token`
- Scopes: `crm.objects.contacts.read/write`, `crm.objects.companies.read/write`, `oauth`

The same path with `code` or `error` is the OAuth callback (BE #802). The Vercel adapter also keeps `GET /api/integrations/hubspot/callback` because `HUBSPOT_REDIRECT_URI` is already that URL.

### PATCH `/api/integrations/hubspot/settings`

```json
{ "static_list_id": "<optional hubspot list id>" }
```

Stub only. Export does not require a static list. Default HubSpot write is **Contact + Company upsert** from restaurant lead fields.

### POST `/api/integrations/crm/export`

Used **only** when `active=hubspot`. This FE sends `{ "leadId" }` to match Salesforce. BE #802 also accepts `{ "restaurant_id" }`.

```json
{ "leadId": "<restaurant uuid>" }
```

Success (BE #802):

```json
{
  "ok": true,
  "provider": "hubspot",
  "status": "exported",
  "export_id": "<uuid>",
  "company_id": "111",
  "contact_id": "456"
}
```

The FE maps `contact_id` onto the existing export receipt and builds a safe `app.hubspot.com` contact URL when the HubSpot portal id is known.

When `active=salesforce`, this FE calls `POST /api/integrations/salesforce/export` `{ leadId }` instead. The BE (and the matching Next adapter) returns `{ "code": "salesforce_handled_by_frontend" }` if Salesforce-active export hits `/crm/export`.

When `CRM_BACKEND_URL` is set, the Next CRM/HubSpot routes proxy to Hetzner BE #802. Unset / 404 / 5xx fall back to the local adapters. Apply `supabase/migrations/20260915160000_hubspot_crm_active.sql` before a HubSpot connect smoke.

## FE fallback

If `GET /api/integrations/crm` is missing (`404` / unavailable), the browser falls back to Salesforce-only `GET /api/integrations/salesforce/status` and treats a connected Salesforce org as active. Salesforce export never depends on `/crm/export`.

## Errors

JSON `{ "error": string, "code": string }`. Codes include Salesforce-style `unauthorized`, `forbidden`, `no_connection`, `no_active_crm`, `reconnect_required`, `invalid_request`, `not_found`, `busy`, `export_uncertain`, `export_pending`, plus `salesforce_handled_by_frontend`.

## Assets

- `frontend/public/assets/hubspot-logo-orange.svg` — official orange sprocket
- `frontend/public/assets/hubspot-logo.svg` — same orange mark
- `frontend/public/assets/hubspot-logo.png` — 256×256 raster of the orange mark (export button)

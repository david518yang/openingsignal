# FM-OS-194 — FE ↔ Hetzner BE #802 CRM contract

See `docs/fm-os-194-be-coord.md` in the openingsignal repo (same content).

Canonical routes are **openingsignal_backend PR #802**. This FE does not invent extra unified paths. Salesforce OAuth and Salesforce lead export stay on the existing **Vercel frontend** Salesforce routes. The Hetzner BE refuses a Salesforce-active call to `POST /api/integrations/crm/export` with `salesforce_handled_by_frontend`.

## Canonical BE #802 routes

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/integrations/crm` | Status for both CRMs + `active` |
| POST | `/api/integrations/crm/active` | Body `{ active: "salesforce" \| "hubspot" \| "none" }` (not `{ provider }`) |
| GET/POST | `/api/integrations/hubspot/connect` | PKCE start + OAuth callback |
| POST | `/api/integrations/hubspot/disconnect` | |
| PATCH | `/api/integrations/hubspot/settings` | `{ static_list_id }` stub (ignored on export) |
| POST | `/api/integrations/crm/export` | Lead id → HubSpot Company + Contact when `active=hubspot` |

## FE call sites

- Status: `GET /api/integrations/crm` team-level (not `/crm/status`, no `?leadId=`)
- Set active: `POST /api/integrations/crm/active` `{ active }` (not `{ provider }`)
- HubSpot connect / disconnect / settings: `/api/integrations/hubspot/*` only
- Export: `POST /api/integrations/crm/export` `{ leadId }` when `active=hubspot` (BE also accepts `restaurant_id`; success `{ok, provider, status, export_id, company_id, contact_id}`); `POST /api/integrations/salesforce/export` when `active=salesforce`
- Wire via `CRM_BACKEND_URL`. Migration required before connect smoke. See `PR.md`.

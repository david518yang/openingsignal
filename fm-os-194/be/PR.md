# FM-OS-194-BE — openingsignal_backend PR #802 (ready to wire, not merged)

https://github.com/david518yang/openingsignal_backend/pull/802

## Canonical routes

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/integrations/crm` | Team-level status both CRMs + `active` (no `?leadId=`) |
| POST | `/api/integrations/crm/active` | `{ active: "salesforce" \| "hubspot" \| "none" }` |
| GET/POST | `/api/integrations/hubspot/connect` | PKCE start + callback |
| POST | `/api/integrations/hubspot/disconnect` | |
| PATCH | `/api/integrations/hubspot/settings` | `{ static_list_id }` stub (ignored on export) |
| POST | `/api/integrations/crm/export` | `{ leadId }` preferred (also accepts `restaurant_id`) |

Salesforce OAuth/export stay on the Vercel frontend. BE refuses Salesforce-active export with `salesforce_handled_by_frontend`.

## Export

This FE sends `{ "leadId" }` (Salesforce-identical). BE also accepts `{ "restaurant_id" }`.

Success:

```json
{
  "ok": true,
  "provider": "hubspot",
  "status": "exported",
  "export_id": "<uuid>",
  "company_id": "<hubspot company id>",
  "contact_id": "<hubspot contact id>"
}
```

## FE wiring

This FE (openingsignal PR) same-origin routes proxy to `CRM_BACKEND_URL` when set:

- `GET /api/integrations/crm`
- `POST /api/integrations/crm/active`
- `POST /api/integrations/crm/export` (HubSpot-active only)
- `GET/POST /api/integrations/hubspot/connect`
- `POST /api/integrations/hubspot/disconnect`
- `PATCH /api/integrations/hubspot/settings`

Salesforce stays on existing Vercel paths. Settings Enable and the lead Export logo read `active` from `GET /crm`.

404 / 5xx / unset `CRM_BACKEND_URL` fall back to the local Next adapters so the FE PR stays reviewable before BE merge.

## Migration / smoke

Apply `supabase/migrations/20260915160000_hubspot_crm_active.sql` (and any BE #802 migrations) **before** a HubSpot connect smoke. Without the unique `(team_id, provider)` + `crm_settings` tables, connect/enable will fail.

Do not merge this FE PR from the agent. Do not merge BE #802 from this work.

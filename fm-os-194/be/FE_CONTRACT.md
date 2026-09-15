# FE contract — Hetzner openingsignal_backend PR #802

Do not invent FE-only paths. Match this table exactly.

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/integrations/crm` | Team-level status both CRMs + `active` (no `?leadId=`) |
| POST | `/api/integrations/crm/active` | Body `{ active: "salesforce" \| "hubspot" \| "none" }` (not `{ provider }`) |
| GET/POST | `/api/integrations/hubspot/connect` | PKCE start + callback |
| POST | `/api/integrations/hubspot/disconnect` | |
| PATCH | `/api/integrations/hubspot/settings` | `{ static_list_id }` stub (ignored on export) |
| POST | `/api/integrations/crm/export` | `{ leadId }` preferred (also accepts `restaurant_id`) → HubSpot Company + Contact when `active=hubspot` |

Salesforce OAuth/export stay on the Vercel frontend (existing SF routes). BE refuses SF-active export with `salesforce_handled_by_frontend`.

GET `/api/integrations/crm`:

```json
{
  "salesforce": { "connected": true, "enabled": false },
  "hubspot": { "connected": true, "enabled": true },
  "active": "hubspot"
}
```

POST `/api/integrations/crm/export` success:

```json
{
  "ok": true,
  "provider": "hubspot",
  "status": "exported",
  "export_id": "<uuid>",
  "company_id": "<id>",
  "contact_id": "<id>"
}
```

Apply the HubSpot CRM migration before a connect smoke.

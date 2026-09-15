# FE contract — Hetzner openingsignal_backend PR #802

Do not invent FE-only paths. Match this table exactly.

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/integrations/crm` | Status both CRMs + `active` |
| POST | `/api/integrations/crm/active` | Body `{ active: "salesforce" \| "hubspot" \| "none" }` (not `{ provider }`) |
| GET/POST | `/api/integrations/hubspot/connect` | PKCE start + callback |
| POST | `/api/integrations/hubspot/disconnect` | |
| PATCH | `/api/integrations/hubspot/settings` | `{ static_list_id }` stub (ignored on export) |
| POST | `/api/integrations/crm/export` | Lead id → HubSpot Company + Contact upsert when `active=hubspot` |

Salesforce OAuth/export stay on the Vercel frontend (existing SF routes). BE refuses SF-active export with `salesforce_handled_by_frontend`.

GET `/api/integrations/crm` body:

```json
{
  "salesforce": { "connected": true, "enabled": false },
  "hubspot": { "connected": true, "enabled": true },
  "active": "hubspot"
}
```

# FM-OS-194 — FE CRM contract (parallel to Salesforce)

Opening Signal FE (`david518yang/openingsignal`, PR for HubSpot alongside Salesforce) mirrors the existing Salesforce Next.js routes. Hetzner FM-OS-194-BE can own these later; the FE adapters live under `frontend/src/app/api/integrations/`.

Pilot gate is unchanged: `SALESFORCE_ADMIN_USER_IDS` + `SALESFORCE_PILOT_TEAM_ID`. HubSpot reuses that allowlist. Bearer: `Authorization: Bearer <supabase access_token>`. Same-origin cookies for OAuth browser binding (`os_salesforce_oauth` / `os_hubspot_oauth`).

## Per-provider routes (Salesforce today → HubSpot the same)

| Verb | Path | Body | Success |
| --- | --- | --- | --- |
| GET | `/api/integrations/{provider}/connect` | none | `{ authorizationUrl }` + HttpOnly binding cookie |
| POST | `/api/integrations/{provider}/connect` | none / `{}` | same as GET (HubSpot BE may POST; FE still **GET**s like Salesforce) |
| GET | `/api/integrations/{provider}/callback` | query `code`, `state` | 303 → `/settings/integrations?{provider}=connected\|<error>` |
| GET | `/api/integrations/{provider}/status` | query `leadId?` | status JSON below |
| POST | `/api/integrations/{provider}/disconnect` | `{}` | `{ disconnected: true }` |
| POST | `/api/integrations/{provider}/export` | `{ leadId, listId? }` | export JSON below |

`provider` is `salesforce` or `hubspot`.

### Connect / PKCE

FE calls **GET** `/api/integrations/{provider}/connect` with no body (Salesforce-identical). Response `{ authorizationUrl }`. The server starts Authorization Code + **S256 PKCE** + client secret:

- authorize query includes `state`, `code_challenge`, `code_challenge_method=S256`
- token exchange sends `code_verifier` (HubSpot and Salesforce)
- HubSpot authorize host: `https://app.hubspot.com/oauth/authorize`
- HubSpot token: `https://api.hubapi.com/oauth/v1/token`
- Scopes: `crm.objects.contacts.read/write`, `crm.objects.companies.read/write`, `oauth`

### Status (Salesforce-shaped, plus HubSpot `enabled`)

```json
{
  "featureEnabled": true,
  "connected": true,
  "canManage": true,
  "teamAvailable": true,
  "requiresReconnect": false,
  "enabled": true,
  "connection": { "orgId": "00D…", "portalId": "123" },
  "export": null
}
```

`connection.orgId` is Salesforce; `connection.portalId` is HubSpot. When `leadId` is present, `export` is the receipt for that lead on this provider.

### Export payload / result

Request (Salesforce: `leadId` only; HubSpot may add the stub):

```json
{ "leadId": "<restaurant uuid>", "listId": "<optional hubspot list id>" }
```

`listId` is **optional**. Omit unless a later Settings value exists. Default HubSpot write is **Contact + Company upsert** from restaurant lead fields. List membership is a stub: accept and ignore until BE implements it. Do not require a static list up front.

```json
{
  "status": "exported",
  "provider": "hubspot",
  "recordId": "456",
  "recordUrl": "https://app.hubspot.com/contacts/{portal}/contact/456",
  "alreadyExported": false
}
```

`status`: `exported` | `pending` | `uncertain`. Safe HubSpot record URLs: `https://app.hubspot.com/contacts/{portal}/contact/{id}` or `/contacts/{portal}/record/0-1/{id}`.

Salesforce export stays `{ leadId }` only (`exportLeadId` rejects extra keys). Unified CRM export allows `listId`.

## Unified CRM routes (what Settings + Export actually call)

| Verb | Path | Body | Notes |
| --- | --- | --- | --- |
| GET | `/api/integrations/crm/status?leadId=` | | composed `CrmStatus` |
| POST | `/api/integrations/crm/active` | `{ "provider": "salesforce" \| "hubspot" \| "none" }` | mutual exclusive |
| POST | `/api/integrations/crm/export` | `{ "leadId", "listId?" }` | uses the **enabled** CRM |

### Active CRM

Exactly one CRM may be enabled:

- `"salesforce"` or `"hubspot"` — must already be `connected`
- `"none"` — disable export (FE sends this; `null` is also accepted)

Response is the same `CrmStatus` as GET status:

```json
{
  "featureEnabled": true,
  "teamAvailable": true,
  "canManage": true,
  "activeCrm": "hubspot",
  "providers": {
    "salesforce": { "connected": true, "enabled": false, "canManage": true, "requiresReconnect": false, "connection": { "orgId": "00D…" } },
    "hubspot": { "connected": true, "enabled": true, "canManage": true, "requiresReconnect": false, "connection": { "portalId": "123" } }
  },
  "export": null
}
```

`activeCrm` is `null` when provider is `none`. Enabling one disables the other.

## FE fallback

If `GET /api/integrations/crm/status` or `POST /api/integrations/crm/export` is missing (`404` / unavailable), the browser falls back to Salesforce-only `/api/integrations/salesforce/*` and treats a connected Salesforce org as active.

## Errors

JSON `{ "error": string, "code": string }` with Salesforce-style codes: `unauthorized`, `forbidden`, `no_connection`, `no_active_crm`, `reconnect_required`, `invalid_request`, `not_found`, `busy`, `export_uncertain`, `export_pending`.

## Assets

- `frontend/public/assets/hubspot-logo-orange.svg` — official orange sprocket
- `frontend/public/assets/hubspot-logo.svg` — same orange mark
- `frontend/public/assets/hubspot-logo.png` — 256×256 raster of the orange mark (export button)

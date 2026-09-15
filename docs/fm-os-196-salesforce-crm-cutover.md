# FM-OS-196 — Salesforce FE cutover to FastAPI CRM

`CRM_BACKEND_URL` is the server-side cutover flag. When it is configured, the
existing same-origin Next routes proxy Salesforce and HubSpot requests to the
FastAPI CRM backend. When it is unset, or the backend route is unavailable, the
legacy local adapters—including active-Salesforce dispatch from the shared CRM
export route—remain as a temporary review/development fallback.

## Browser and proxy contract

| Method | Browser route | FastAPI route |
| --- | --- | --- |
| GET | `/api/integrations/crm` | `/api/integrations/crm` |
| POST | `/api/integrations/crm/active` | `/api/integrations/crm/active` |
| POST | `/api/integrations/crm/export` | `/api/integrations/crm/export` |
| GET | `/api/integrations/salesforce/connect` | `/api/integrations/salesforce/connect` |
| GET | `/api/integrations/salesforce/callback` | `/api/integrations/salesforce/callback` |
| GET | `/api/integrations/salesforce/status` | `/api/integrations/salesforce/status` |
| POST | `/api/integrations/salesforce/disconnect` | `/api/integrations/salesforce/disconnect` |

The deprecated browser route `/api/integrations/salesforce/export` is retained
for compatibility, but its proxy target is the shared
`POST /api/integrations/crm/export`. New browser calls use the shared route for
both active providers. HubSpot paths and Settings UX are unchanged.

## Pilot gate

The Salesforce controls remain fail-closed. FastAPI owns the production
`SALESFORCE_ADMIN_USER_IDS` and `SALESFORCE_PILOT_TEAM_ID` checks after cutover;
the local fallback preserves the same checks. A slim CRM status without
explicit pilot metadata does not make the controls visible by itself.

## Registered callback and host cutover

The registered Salesforce callback remains
`https://api.openingsignal.com/integrations/salesforce/callback`.

- While `api.openingsignal.com` still routes the callback to the frontend, the
  callback-only Worker forwards to the Next alias
  `/integrations/salesforce/callback`, which reaches the canonical same-origin
  handler and then FastAPI through `CRM_BACKEND_URL`.
- Once Hetzner confirms `api.openingsignal.com` serves FastAPI, the backend's
  legacy `/integrations/salesforce/callback` alias can receive it directly.
- Until that confirmation, keep the interim `CRM_BACKEND_URL` only in the
  deployment environment. Never save a trycloudflare hostname as the final
  Salesforce or HubSpot OAuth callback setting.

Merge/deploy order matters: deploy the backend Salesforce routes and pilot
gates before enabling this frontend cutover in production.

# FM-OS-199 — HubSpot app credentials in Settings

Team-level HubSpot OAuth app credentials (Client ID, Client Secret, Redirect
URI) plus the optional static list ID are entered on **Settings → Integrations
→ HubSpot** and stored by the FastAPI CRM backend, encrypted at rest with
`CRM_TOKEN_ENCRYPTION_KEY`. The Next frontend never stores, logs, or returns
the secret; it only forwards the PATCH through the existing same-origin proxy.

## Contract (extends the existing route; no new BE paths)

| Method | Browser route | FastAPI route | Body |
| --- | --- | --- | --- |
| PATCH | `/api/integrations/hubspot/settings` | same | `{ client_id?, client_secret?, redirect_uri?, static_list_id? }` |
| GET | `/api/integrations/crm` | same | read model under `hubspot.settings` |

PATCH semantics (BE `hs-settings-be` dig):

- omit a field = leave unchanged; `null` / `""` = clear
- `client_secret` is **write-only**; sending only `static_list_id` never wipes it
- upsert is allowed before the OAuth connect
- OAuth start / token exchange prefer stored team credentials, then process env

Read model (PATCH response `{ settings }` and `GET /crm` → `hubspot.settings`):

```json
{
  "client_id": "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx",
  "client_secret_set": true,
  "redirect_uri": "https://api.openingsignal.com/api/integrations/hubspot/connect",
  "static_list_id": "123",
  "source": "team"
}
```

`client_secret_set` (boolean) is the public field. The raw secret is never
returned. If `GET /crm` does not yet include `hubspot.settings`, the form starts
empty with the default Redirect URI.

## Frontend behaviour

- Fields render inside the HubSpot integration card for team owners only
  (`teamAvailable && canManage`), mirroring the Salesforce card styling.
- Default Redirect URI: `https://api.openingsignal.com/api/integrations/hubspot/connect`
  (`hubspotRedirectUriFor(origin)` derives CRM origin + `/api/integrations/hubspot/connect`).
- The secret input is `type="password"`, `autocomplete="new-password"`, always
  blank on load, and shows a "configured" placeholder when `client_secret_set`.
- The form sends a **partial PATCH** with only changed fields. The secret is
  included only when typed, so untouched saves never clear it.
- Validation: Client ID has no whitespace; Redirect URI is absolute `https`
  (http only for `localhost`) with no query, fragment, or credentials; a new
  Client ID needs a secret unless one is already stored.
- The Next proxy re-serialises the settings JSON through
  `redactHubSpotSecret()` so even a mis-behaving upstream cannot leak
  `client_secret` / `client_secret_encrypted` to the browser.
- With `CRM_BACKEND_URL` unset, the local Next adapter still accepts the
  `static_list_id` stub but refuses credential fields with
  `503 crm_backend_required`. It has no encrypted store for them and must not
  invent one.

## Security invariants

- No `NEXT_PUBLIC_*` involvement; no secret in any client bundle, build env, or
  local storage.
- Secret travels once: browser → same-origin Next route (Bearer + cookie) →
  `CRM_BACKEND_URL` over https. Responses carry `Cache-Control: no-store`.
- `HUBSPOT_CLIENT_ID` / `HUBSPOT_CLIENT_SECRET` process env on the backend
  remain the fallback when a team has not saved app credentials.

## Assets

- `frontend/public/assets/hubspot-logo-captain.png` — HubSpot "captain" mark
  (1547×1623), now used by `HubSpotLogo` for Settings and the export button.
- `hubspot-logo.png` / `hubspot-logo*.svg` — previous simple-icons sprocket,
  kept for reference.

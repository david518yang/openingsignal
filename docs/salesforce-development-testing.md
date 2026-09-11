# Salesforce admin pilot: test from your Mac, run on the server

You do **not** need the repository on your Mac. The customer app and its API run together in Next.js; your Mac only needs a browser. The Python backend is the ingestion pipeline and is not part of CRM OAuth. The recommended milestone is: merge the reviewed PR, configure/deploy the admin pilot, then use the normal OpeningSignal website from your Mac.

## Access before a Teams product exists

Salesforce is disabled unless the server explicitly lists the signed-in Supabase user UUID in `SALESFORCE_ADMIN_USER_IDS`. It also requires `SALESFORCE_PILOT_TEAM_ID` to identify a private team owned by that user. `profiles.tier`, subscription status, and browser-supplied team IDs do not grant CRM access. Ordinary users see neither the Salesforce action nor the Integrations settings link, even if they have a team or an `admin` profile value.

The private pilot team is only a connection ownership container. It does not create a paid plan, change a subscription, consume a Salesforce license on OpeningSignal, or require a new pricing tier. One fixed team currently has one owning pilot admin. Listing more UUIDs does not grant ownership of that team to other users.

When a real Teams/license product exists, add a verified server-side entitlement and trustworthy team membership check before enabling customers. Do not remove the allowlist and trust the old writable profile team/tier fields. Existing team invitation routes and billing behavior remain unchanged in this pilot PR.

## 1. Salesforce External Client App

Use your existing **openingsignal crm integration**, API name `openingsignal_crm_integration`.

In Salesforce Setup → External Client App Manager → open the app → Consumer Key and Secret / Manage Consumer Details, obtain Client ID and Client Secret. Put them in the server's secret environment, not this repo, client JavaScript, screenshots, or chat.

Keep the callback already configured:

```
https://api.openingsignal.com/integrations/salesforce/callback
```

Enable `api` and `refresh_token` scopes. Full Access may remain temporarily during testing, but Full Access alone does not return a refresh token. Enable Require Secret for Web Server Flow, Require Secret for Refresh Token Flow, and Require PKCE for supported flows. OpeningSignal sends Authorization Code + S256 PKCE + server-side client secret. The Developer Edition user needs permission to create standard Leads and write the mapped fields. Use `login.salesforce.com` for standalone Developer Edition, `test.salesforce.com` only for Salesforce sandboxes.

## 2. After merge: database and private pilot team

Deployment is conditional on the PR being merged. There is **one** migration in the final pilot:

```
supabase/migrations/20260909182227_salesforce_crm_export.sql
```

Apply it once to the target Supabase project using its SQL editor or, from the repository root:

```bash
psql "$DEPLOY_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/migrations/20260909182227_salesforce_crm_export.sql
```

It creates service-only `crm_connections`, `crm_oauth_states`, `crm_exports` and a service-only connection lease RPC. It assumes the existing OpeningSignal schema. Do not apply historical migrations or reset an existing database.

If the pilot admin has no owned team, an operator creates a private ownership container in the target database after merge, substituting the verified Supabase Auth UUID:

```sql
insert into public.teams (id, owner_id, name, seat_count)
select gen_random_uuid(), p.user_id, 'Salesforce admin pilot', 1
from public.profiles p
where p.user_id = 'PILOT-ADMIN-AUTH-UUID'
  and not exists (
    select 1 from public.teams t where t.owner_id = p.user_id
  )
returning id, owner_id;

select id, owner_id, name from public.teams
where owner_id = 'PILOT-ADMIN-AUTH-UUID';
```

Choose that private team's returned UUID for the server config. Do not change `profiles.tier`, `team_id`, billing status or subscriptions. The signed-in admin must already have a profile; existing OpeningSignal admins already have map access.

## 3. After merge: production environment

Add these to the **Next.js production server's environment** (existing hosting is Vercel, project `openingsignal`). A checked-in template is `deploy/salesforce-production.env.example`:

```dotenv
NEXT_PUBLIC_APP_URL=https://www.openingsignal.com
SALESFORCE_CLIENT_ID=YOUR-CONSUMER-KEY
SALESFORCE_CLIENT_SECRET=YOUR-CONSUMER-SECRET
SALESFORCE_REDIRECT_URI=https://api.openingsignal.com/integrations/salesforce/callback
SALESFORCE_LOGIN_BASE_URL=https://login.salesforce.com
SALESFORCE_API_VERSION=67.0
SALESFORCE_COOKIE_DOMAIN=openingsignal.com
SALESFORCE_TOKEN_ENCRYPTION_KEY=BASE64-ENCODED-32-BYTE-KEY
SALESFORCE_ADMIN_USER_IDS=PILOT-ADMIN-AUTH-UUID
SALESFORCE_PILOT_TEAM_ID=PRIVATE-TEAM-UUID
```

Generate the encryption key once with `openssl rand -base64 32`. Store it securely and retain it across deploys/restarts. Existing Supabase URL/publishable key, server-only `SUPABASE_SERVICE_ROLE_KEY`, and map configuration remain required. No Salesforce secret has a `NEXT_PUBLIC_` prefix. Empty admin allowlist leaves the feature off for everyone.

The callback URI must exactly match Salesforce, including scheme/path. The shared-domain, Secure HttpOnly cookie binds the authorization to the browser across `www` and `api`.

## 4. After merge: deploy the application and callback route

The repository contains Next/Vercel deployment configuration and GitHub's current main commit has a successful Vercel deployment check. After merge, verify the deployed application matches the merged SHA and redeploy that SHA after adding environment values. Restarting Python ingestion does not deploy this customer API.

`api.openingsignal.com` currently sits behind Cloudflare and the callback returned 404 during inspection. Its routing is not managed by a local nginx/cloudflared service on this VPS. This PR supplies a narrow Worker in `deploy/salesforce-callback/`:

```
api.openingsignal.com/integrations/salesforce/callback
  -> https://www.openingsignal.com/integrations/salesforce/callback
  -> Next.js Salesforce callback handler
```

Deploy that Worker through Cloudflare Workers after the Next app is live. Use the checked-in Wrangler config (requires an authenticated Cloudflare account with zone/Workers deployment access):

```bash
cd deploy/salesforce-callback
npx wrangler deploy --config wrangler.jsonc
```

The configured route only matches the callback prefix, and the Worker accepts only the exact callback path. It forwards code/state/error and the OAuth binding cookie to a fixed HTTPS destination, preserves the clean redirect and cookie clearing, and emits no request logs. Workers observability/preview URLs are disabled. Keep query strings out of any account-level HTTP/Logpush/access logging too. Verify no Cloudflare Access challenge intercepts this callback. Do not repoint the entire API hostname.

Verify the public callback without a code/state: it should return 303 to `https://www.openingsignal.com/settings/integrations?salesforce=invalid_state`, not 404 or a gateway login page. This is a routing test, not successful OAuth.

## 5. Browser test from your Mac

1. Open `https://www.openingsignal.com` and sign into the allowlisted admin account.
2. Open Settings → Integrations, or `/settings/integrations` directly.
3. Click Connect Salesforce. An authenticated request creates a random ten-minute state and PKCE verifier; the server sets the binding cookie and returns the Salesforce authorization URL. No OpeningSignal bearer token goes into the URL.
4. Log into your Developer Edition org and authorize the app.
5. Salesforce returns to the registered `api` callback. The Worker forwards it to Next.js. The handler consumes state once, rechecks pilot eligibility/ownership, exchanges the code server-side, and stores encrypted credentials.
6. OpeningSignal redirects to its clean Integrations page and shows Salesforce Connected.
7. Open a known restaurant at `/restaurantmap?id=LEAD-UUID`; click Export to Salesforce.
8. The browser sends only `{ "leadId": "..." }`. The server loads the published/visible canonical lead, reserves the export in PostgreSQL, creates a Salesforce Lead, and saves its returned ID.
9. Open Salesforce App Launcher → Sales → Leads. Verify the restaurant and mapped fields below. OpeningSignal shows Exported and a token-free View in Salesforce link.
10. Reload the lead. It must still show Exported. Repeating the API request returns the saved ID; it must not create a second Salesforce Lead. Concurrent exports are also covered by automated tests.
11. Redeploy/restart Next.js with the same database and encryption key. Connection and receipt must persist; a different lead should export without reconnecting.
12. Expired-access-token refresh is tested automatically with mocks: one refresh, persist any rotated token, retry once. No manual token hacking needed. A revoked/expired refresh token asks you to reconnect.

## Fields sent to Salesforce

| OpeningSignal canonical source | Standard Salesforce Lead field |
| --- | --- |
| `restaurant_name` | `Company` (255 characters), `LastName` (80 characters) |
| first usable `phone_numbers[].number` | `Phone` |
| resolved `web_presence` website | `Website` |
| `address`, `city`, `state`, `zip_code` | `Street`, `City`, `State`, `PostalCode` |
| lead URL, operational status, opening estimate, concise brief | `Description` (at most 2,000 characters) |

No person FirstName, email, custom fields, Accounts, Contacts or Opportunities are sent in V1. Optional missing fields are omitted. Required Company/LastName use the restaurant name because this is a restaurant prospect rather than a named person. Salesforce custom required-field rules may reject the export; their safe errors are surfaced.

## Safe database readback

Use the target project's administrative SQL editor, never browser Supabase queries to the CRM tables:

```sql
select id, team_id, salesforce_org_id, salesforce_user_id, status,
       connected_by_user_id, updated_at
from public.crm_connections where team_id = 'PRIVATE-TEAM-UUID';

select team_id, crm_connection_id, opening_signal_lead_id, status,
       external_record_id, external_instance_url, updated_at
from public.crm_exports
where team_id = 'PRIVATE-TEAM-UUID'
  and opening_signal_lead_id = 'LEAD-UUID';
```

Expect one connected connection and one exported receipt for that lead. Never select ciphertext/token columns for screenshots. Disconnect erases local credentials and retains receipts. Reconnect to the same Salesforce org preserves duplicate history; switching Salesforce orgs is blocked in V1. An uncertain timeout/crash leaves an export pending/uncertain; check Salesforce and reconcile it before another create attempt. This is deliberately fail-closed, not continuous sync.

## Alternative: pre-merge test on the VPS through SSH

Keep the server changes private. On the VPS, configure `frontend/.env.local` against a development Supabase project with the migration and private pilot team. Override app URL/callback to localhost and leave `SALESFORCE_COOKIE_DOMAIN` unset:

```dotenv
NEXT_PUBLIC_APP_URL=http://localhost:3000
SALESFORCE_REDIRECT_URI=http://localhost:3000/api/integrations/salesforce/callback
```

Register that additional localhost URL in Salesforce. On the VPS:

```bash
cd /home/clawd/salesforce-integration-20260909/frontend
npm run dev -- --hostname 127.0.0.1 --port 3000
```

On your Mac, using your usual authorized SSH login to this VPS (its inspected Tailscale address is `100.71.73.72`, hostname `openclaw-prod`):

```bash
ssh -N -L 3000:127.0.0.1:3000 root@100.71.73.72
```

Keep that terminal open and browse `http://localhost:3000` on your Mac. Browser traffic, including Salesforce's localhost callback, travels through SSH to Next.js on the VPS. Your Mac does not run Node or need a checkout. Use the localhost callback for this tunnel test; the public callback is for the deployed app.

## Automated checks

From `frontend/`: `npm test`, `npm run test:salesforce-ui`, `npm run test:salesforce-routes`, `npm run typecheck`, `npm run lint`, `npm run build`, and `node scripts/test-salesforce-browser.cjs`. Browser smoke uses mocked HTTP and requires installed Playwright Chromium or `CHROMIUM_EXECUTABLE`. From repo root: `node --test deploy/salesforce-callback/worker.test.mjs`.

`frontend/scripts/test-salesforce-schema.mjs` uses disposable PGlite 0.3.14 (pass its module URL in `PGLITE_MODULE`) and never touches production. Final counts and route test commands are in the implementation report. Automated Salesforce behavior is mocked; only steps 5–12 with your actual authorization prove the real Developer Edition integration.

References: [Salesforce Web Server Flow](https://help.salesforce.com/s/articleView?id=sf.remoteaccess_oauth_web_server_flow.htm&language=en_US&type=5), [ECA OAuth settings](https://help.salesforce.com/s/articleView?id=xcloud.configure_external_client_app_oauth_settings.htm&language=en_US), [scopes](https://help.salesforce.com/s/articleView?id=sf.remoteaccess_oauth_tokens_scopes.htm&language=en_US&type=5), [Cloudflare route configuration](https://developers.cloudflare.com/workers/configuration/routing/routes/), [Vercel environment configuration](https://vercel.com/docs/cli/env).

### Restaurant Lead export fields

The pilot Salesforce Lead object must expose these writable fields to the connected user:

| Salesforce API name | Source and format |
| --- | --- |
| `operational_status__c` | Restricted picklist: `pre_open` → `pre open`, `newly_operational` → `newly operational`. Other statuses are omitted from this field and retained in Description. |
| `Owner_Name__c` | Text(50): saved restaurant owner/operator/proprietor/founder/partner names separated by `; `. Property owners, landlords, and registered agents are excluded. Whole names are preserved; if the list exceeds 50 characters, include as many whole names as fit with `(+N more)`. If no whole name plus the suffix fits (or one name alone exceeds 50), omit the short field and retain full names in Description. |
| `LeadSource` | Always `OpeningSignal`. Added and verified as an active Account/Lead Source picklist value in the Developer Edition on 2026-09-11. |
| `Cuisine__c` | Text(50): humanized `restaurants_prod.lead_analysis_json.concept.cuisine`, using the same cuisine formatter as lead details. No inferred cuisine from the restaurant name. |

Cuisine text is trimmed to the field limit without splitting Unicode surrogate pairs. Description contains only a known operational status and one line per qualifying person with their saved roles. It omits phone, email, cuisine, and missing-value placeholders; an empty Description is omitted. The primary phone goes to standard `Phone`. Missing custom values are omitted. Address exports use `Street`, `City`, and `PostalCode` from the saved address columns. Recognized US state codes or full state names map to `StateCode` paired with `CountryCode: US`, avoiding state-without-country picklist errors. Missing address parts are omitted; unknown states do not imply a country. Street formatting removes a repeated city/state/ZIP suffix. This pilot mapping requires Salesforce state/country picklists, as enabled in the test org. `Company` uses `business_entity_name` when present, falling back to restaurant name; `LastName` always uses restaurant name; standard Salesforce `Status` and `OwnerId` are not populated.

Verified field API names/types in the Developer Edition setup on 2026-09-10. Its status field initially contained one combined value, `pre open, newly operational`; added the two separate values and deactivated the mistaken combined option. Both values must be entered on separate lines when configuring another org. The integration user also needs field-level edit access. No Supabase schema change is required (`cuisine_type` is not a production table column). This remains a create-once export: previously exported records are not automatically updated.

Email exports use valid addresses from `emails` and normalized person contacts. Standard `Email` prefers a business address without a person label, then the first contact address; duplicates are removed case-insensitively. Only the selected address is exported. Additional addresses are not written to Description. Missing/invalid addresses are omitted. Addresses exceeding the [Salesforce Lead Email limit of 80 characters](https://help.salesforce.com/s/articleView?id=sf.leads_fields.htm&language=en_US&type=5) are omitted and never truncated.

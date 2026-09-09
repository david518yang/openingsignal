# Salesforce Developer Edition test

This integration runs in the **Next.js server in the frontend repository**, alongside the existing customer APIs. The Python backend is the ingestion pipeline and is not needed for CRM OAuth/export. Salesforce credentials and encrypted tokens stay on the server. V1 requires an existing OpeningSignal team: its owner connects, and members with restaurant-map access export. There is no additional Salesforce billing gate.

## 1. Find your existing External Client App credentials

In Salesforce Setup → External Client App Manager, open **openingsignal crm integration** (API name `openingsignal_crm_integration`). Open its settings/view and **Consumer Key and Secret / Manage Consumer Details** (Salesforce may request identity verification). Copy the Consumer Key (client ID) and Consumer Secret into the local server environment, never a chat, commit, browser variable, or screenshot.

## 2. Register exact callback URLs

For local testing add this callback in the app OAuth settings:

```
http://localhost:3000/api/integrations/salesforce/callback
```

Keep the production URL you already registered:

```
https://api.openingsignal.com/integrations/salesforce/callback
```

Each environment's `SALESFORCE_REDIRECT_URI` must match its Salesforce entry exactly, including scheme, hostname, port, path, and trailing slash. Use `localhost` consistently rather than switching to `127.0.0.1`. A production callback does not reach your laptop.

The repository includes an alias handler for `/integrations/salesforce/callback`. **Production prerequisite:** route that exact path on `api.openingsignal.com` to this Next.js app, preserving query strings and Cookie/Set-Cookie headers. Bypass any unrelated login gateway for this callback; the handler validates its own OAuth state. At reconnaissance on 2026-09-09 the exact public URL returned **HTTP 404**; no production routing was changed. The intended app origin is `https://www.openingsignal.com` from `frontend/src/lib/site-metadata.ts`.

For this production split-host setup set `SALESFORCE_COOKIE_DOMAIN=openingsignal.com`. This enables the short-lived HttpOnly OAuth binding cookie across the app and callback hosts. Only the fixed OpeningSignal HTTPS domain family is accepted. Leave this unset locally. Configure the proxy/host logging to omit query strings on callback paths; never send OAuth callback URLs to analytics.

## 3. OAuth scopes

Enable **Manage user data via APIs (`api`)** and **Perform requests at any time (`refresh_token`, `offline_access`)**. The application requests `api refresh_token`. Full Access may remain enabled during development, but **`full` alone does not return a refresh token**. Explicitly enable the two scopes above. Before production remove Full Access and retain the narrow scopes. The Salesforce user also needs API access and permission to create Leads and write the mapped standard fields.

## 4. External Client App security settings

Use OAuth **Web Server / Authorization Code Flow**. Enable **Require Secret for Web Server Flow**, **Require Secret for Refresh Token Flow**, and **Require Proof Key for Code Exchange (PKCE) extension for Supported Authorization Flows**. OpeningSignal always sends S256 PKCE. Do not enable client credentials or username/password authentication for this integration. Refresh-token rotation is supported: the server persists replacement tokens and serializes refresh operations. Configure a refresh-token lifetime compatible with your testing; expiry/revocation produces a reconnect prompt.

A standalone Developer Edition org uses `https://login.salesforce.com`. `https://test.salesforce.com` is for sandboxes. If the app's policy allows only preapproved users, assign the test user the required app access. A locally distributed ECA is sufficient when the app and test user belong to the same Developer Edition org; distribution to customer orgs is later work.

## 5. Prepare database and local environment

Use a development Supabase project with the existing OpeningSignal schema, a signed-in account, an existing team, and a visible test restaurant. Apply these two migrations to that development database before starting, in this order:

```bash
psql "$DEVELOPMENT_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/migrations/20260909182227_salesforce_crm_export.sql
psql "$DEVELOPMENT_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/migrations/20260909182317_crm_membership_integrity.sql
```

Run from the repository root; `DEVELOPMENT_DATABASE_URL` must be your development database connection string. These files can also be run once in that project's Supabase SQL editor. The membership migration makes team assignment server-controlled and replaces old team-UUID invite links with private invitation tokens. Existing memberships remain; owners obtain fresh invitation links from Team Settings. Existing membership data should be reviewed by owners before enabling a production Salesforce connection because the old profile policy permitted self-assignment. The repository's migrations are incremental against an existing schema, not a complete empty-project bootstrap. Do not apply all historical migrations blindly. Never point a disposable fixture/reset command at production.

In `frontend/.env.local` (copy `frontend/.env.example` if needed):

```dotenv
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_SUPABASE_URL=https://YOUR-DEVELOPMENT-PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR-PUBLISHABLE-KEY
SUPABASE_SERVICE_ROLE_KEY=YOUR-SERVER-ONLY-SERVICE-ROLE-KEY
NEXT_PUBLIC_MAPBOX_TOKEN=YOUR-PUBLIC-MAPBOX-TOKEN
SALESFORCE_CLIENT_ID=YOUR-CONSUMER-KEY
SALESFORCE_CLIENT_SECRET=YOUR-CONSUMER-SECRET
SALESFORCE_REDIRECT_URI=http://localhost:3000/api/integrations/salesforce/callback
SALESFORCE_LOGIN_BASE_URL=https://login.salesforce.com
```

Generate a 32-byte encryption key once with `openssl rand -base64 32`, then add `SALESFORCE_TOKEN_ENCRYPTION_KEY=<generated value>` to `frontend/.env.local`. Optional `SALESFORCE_API_VERSION=67.0` is centralized in the server config. Keep the key stable across restarts and deployments. Losing or changing it without re-encrypting stored tokens requires reconnection. Do not prefix any Salesforce variable, encryption key, or service-role key with `NEXT_PUBLIC_`. Supabase Auth must allow your local application return URL as in the existing sign-in setup.

### If your development account has no team yet

Use the existing Team onboarding with Stripe test mode, or create a **development-only** fixture in the development SQL editor after signing in once. Replace the UUID with your Supabase Auth user ID (never a production user/project):

```sql
insert into public.teams (id, owner_id, name, seat_count)
select gen_random_uuid(), 'YOUR-AUTH-USER-UUID', 'Salesforce developer test', 3
where not exists (
  select 1 from public.teams where owner_id = 'YOUR-AUTH-USER-UUID'
);
update public.profiles
set tier = 'team', subscription_status = 'trialing',
    subscription_cancel_at = now() + interval '14 days'
where user_id = 'YOUR-AUTH-USER-UUID';
```

This fixture supplies the existing map-access prerequisite without building new CRM billing logic. The account must already have a `profiles` row. Team owners are derived from `teams.owner_id`; they do not need to self-edit `profiles.team_id`. For a member test, use the fresh invite link from Team Settings and a second development account. A different team's member must never see this connection or its export history.

## 6. Start the application

From the frontend repository:

```bash
cd frontend
npm ci
npm run dev -- --port 3000
```

This one command starts both React UI and the customer backend API. Root `npm run dev` also enters the frontend directory. The Python ingestion backend is optional and does not host the Salesforce callback. If you separately need it, run from your local backend checkout with its configured virtual environment:

```bash
cd openingsignal_backend
.venv/bin/python local_server.py
```

Its inspected entrypoint listens on port 8000. It is a legacy pipeline server; starting it is not a CRM-test prerequisite.

## 7. Connect

1. Sign in at `http://localhost:3000` as the team owner.
2. Open `http://localhost:3000/settings/integrations`.
3. Click **Connect Salesforce**. The UI authenticates a same-origin connect request with the existing OpeningSignal bearer session; the server sets a short-lived binding cookie and returns the Salesforce authorization URL. No OpeningSignal JWT is put in the URL.
4. Sign into your Developer Edition org and authorize the app.
5. Salesforce returns to the exact local callback. OpeningSignal consumes the state once, exchanges the code with its secret and PKCE verifier, and encrypts the connection credentials.
6. The clean integrations page should show Connected. No tokens or authorization code should appear in its URL or status response.
7. In the development database SQL editor inspect only safe metadata:

```sql
select id, team_id, salesforce_org_id, salesforce_user_id, status,
       connected_by_user_id, created_at, updated_at
from public.crm_connections
where team_id = 'YOUR-TEAM-UUID';
```

Match the team, Salesforce organization/user IDs, and `connected` status. Browser Supabase queries to this table are intentionally denied, including encrypted-token columns.

## 8. Export a known lead

Open `http://localhost:3000/restaurantmap?id=YOUR-TEST-RESTAURANT-UUID` and the lead detail panel. Click **Export to Salesforce**. The browser sends only `{ "leadId": "..." }` to `POST /api/integrations/salesforce/export`. The server loads the canonical visible `restaurants_prod` row, reserves the export in PostgreSQL, and creates a standard Salesforce **Lead**. A successful response contains safe record metadata; `crm_exports` contains one successful export row with the Salesforce ID. The UI shows Exported. Inspect the receipt:

```sql
select team_id, crm_connection_id, opening_signal_lead_id, status,
       external_record_id, external_instance_url, exported_by_user_id
from public.crm_exports
where team_id = 'YOUR-TEAM-UUID'
  and opening_signal_lead_id = 'YOUR-TEST-RESTAURANT-UUID';
```

Expect exactly one `exported` row. The record link uses the validated instance URL and Salesforce record ID with no access token; it may require a separate Salesforce browser login.

## 9. Verify in Salesforce

Open App Launcher → Sales → Leads and find the restaurant. Verify Company and LastName use the restaurant name; Phone, Website, Street, City, State, and PostalCode reflect available canonical fields; Description contains the OpeningSignal URL and concise intelligence. Optional fields without values are omitted. Existing Salesforce custom required-field rules can reject a Lead; V1 does not add custom mapping.

## 10. Duplicate test

Reload OpeningSignal and reopen the same lead. It should still show Exported. Repeat the export HTTP request if the exported UI no longer offers an export button: expect the same external record ID and an already-exported result. Confirm exactly one matching Salesforce Lead and one successful export row. Concurrent requests must not produce a second create request.

## 11. Persistence and reconnection

Restart Next.js with the same Supabase project and encryption key. Connection and export state should remain. Export a different lead without reauthorization. Reconnecting the same Salesforce org retains its export history. Switching to a different Salesforce org is deliberately rejected in V1; it requires an explicit future migration, so it cannot silently reset duplicate protection. Disconnect prevents subsequent exports; it does not delete Salesforce Leads or export history.

## 12. Refresh and failure testing

The automated mocked tests exercise expired access token → one refresh → persisted replacement token → one retry. They also test refresh failure, state expiry/replay, unauthorized callers, validation errors, repeated exports, and concurrency. No manual token hacking or revocation is needed. A real expired session is handled on the next export; revoked/expired refresh authorization asks you to reconnect.

If a Salesforce create request times out or its outcome is unknown, OpeningSignal deliberately does not automatically retry creation. Check Salesforce and reconcile the pending/uncertain export before retrying. This preserves duplicate safety across network failure or a process crash; it is not continuous synchronization or automatic recovery.

## Current official references

- [Salesforce Web Server Flow](https://help.salesforce.com/s/articleView?id=sf.remoteaccess_oauth_web_server_flow.htm&language=en_US&type=5)
- [External Client App OAuth settings](https://help.salesforce.com/s/articleView?id=xcloud.configure_external_client_app_oauth_settings.htm&language=en_US)
- [OAuth scopes and the explicit refresh-token requirement](https://help.salesforce.com/s/articleView?id=sf.remoteaccess_oauth_tokens_scopes.htm&language=en_US&type=5)
- [Salesforce Summer 2026 API version 67.0](https://developer.salesforce.com/blogs/2026/06/the-salesforce-developers-guide-to-the-summer-26-release)

- [Salesforce record detail URL convention](https://help.salesforce.com/s/articleView?id=000386286&language=en_US&type=1)

## Verification boundary

Automated results, migration filenames, and remaining review findings are recorded in `salesforce-implementation-report.md`. Live Developer Edition OAuth, actual Salesforce record creation, the final Salesforce UI link, and production callback routing require your credentials/deployment and are not claimed as verified by mocks.

## Repeatable automated checks

From `frontend/`:

```bash
npm test
npm run test:salesforce-ui
npm run typecheck
npm run lint
npm run build
node scripts/test-salesforce-browser.cjs
```

The browser check requires installed Playwright Chromium (`npx playwright install chromium`), or `CHROMIUM_EXECUTABLE` pointing to an existing compatible Chromium executable. It intercepts all HTTP and uses mock authentication; it does not contact Salesforce or Supabase.

For the disposable PostgreSQL checks, install the pinned test engine outside the repo and run:

```bash
SQL_TEST_DIR="$(mktemp -d)"
npm install --prefix "$SQL_TEST_DIR" --no-save --ignore-scripts @electric-sql/pglite@0.3.14
export PGLITE_MODULE="file://$SQL_TEST_DIR/node_modules/@electric-sql/pglite/dist/index.js"
node scripts/test-team-membership.mjs
node scripts/test-salesforce-schema.mjs
```

These scripts create an isolated in-memory schema, never use `DEVELOPMENT_DATABASE_URL` or production credentials, and close it after testing. They verify database permissions and uniqueness in PostgreSQL; they do not claim to run a hosted Supabase/PostgREST stack.

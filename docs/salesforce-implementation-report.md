# Salesforce V1 implementation report

## Architecture reconnaissance

Both repositories were inspected before implementation. The Python `openingsignal_backend` repository is the ingestion/analysis pipeline; its legacy FastAPI `local_server.py` listens on 8000 and has no customer organization/authentication API. Customer backend handlers live in the frontend repository's **Next.js 14 App Router**, `frontend/src/app/api/`, deployed with Vercel conventions. Therefore this feature's server code and database migrations live with the customer application; no ingestion/scraper code changes are required.

- **Authentication:** browser Supabase persisted PKCE session (`frontend/src/lib/supabase-client.ts`); customer API requests send `Authorization: Bearer`; server verifies with `auth.getUser`, uses user-scoped Supabase clients for RLS and a server-only service-role client for protected integration data (`supabase-server.ts`).
- **Organization/roles:** existing `teams` table with text `owner_id`; text `profiles.user_id` and UUID `profiles.team_id`. Owner is the connection administrator; no separate admin membership role exists. Existing current-plan checks in `server-plan-access.ts` gate restaurant visibility/export. Team membership must be protected before using it for CRM credentials.
- **Leads:** customer canonical source `restaurants_prod`; export loads the server-side record and display eligibility, rather than trusting browser fields. Restaurant name, address/city/state/zip_code, canonical phone numbers, website evidence, operational status, opening estimate and brief map to standard Salesforce Lead fields. Deep link is `/restaurantmap?id=<uuid>`.
- **UI:** Tailwind/shadcn-style cards/buttons, Lucide icons, slate/emerald colors. Settings use `SettingsPanel.tsx`, `/settings`, `/settings/team`; canonical drawer is `RestaurantDetailPanel.tsx`. Existing inline error/loading patterns are retained; no new toast system.
- **Secrets:** Next server `.env.local` / deployment environment; existing service-role helper. No existing token encryption facility was found, so server-only AES-256-GCM encryption is introduced with a dedicated stable key and team-bound authenticated data.
- **Migrations:** incremental SQL under root `supabase/migrations/` and older nested frontend migrations; this change uses root migrations generated via Supabase CLI. Existing repository history is not a fresh-database bootstrap.
- **Observability:** existing console logs, Mixpanel and Sentry. Salesforce emits explicit safe structured outcomes. OAuth/integration events are excluded from automatic Sentry errors, transactions and breadcrumbs to prevent credential/request capture.
- **Tests:** existing Node test runner, TypeScript, ESLint; installed `tsx` resolves existing extensionless imports. Feature tests use mocked Salesforce; SQL checks use disposable PGlite; browser smoke uses real React hooks with intercepted HTTP.
- **Existing integrations:** `lib/hubspot.ts` supports OpeningSignal's own marketing capture; it is not a customer CRM connection/export abstraction. V1 adds an isolated Salesforce service, not a generic provider framework.
- **URLs/deployment:** local Next UI and customer API share port 3000. Repository app origin is `https://www.openingsignal.com`. User-registered production callback is `https://api.openingsignal.com/integrations/salesforce/callback`; an alias route is included. Live inspection returned 404 on that URL on 2026-09-09; production hostname routing is a deployment prerequisite, not a completed change.

## Implementation boundaries

Server-only services perform OAuth authorization-code exchange with PKCE, encrypted durable token storage, trusted Salesforce identity/instance validation, refresh-and-retry once, and canonical Lead payload construction. One Salesforce org identity is retained per OpeningSignal team across reconnect/disconnect. Switching Salesforce orgs is deliberately refused in V1 to preserve duplicate history.

PostgreSQL unique constraints reserve each team/connection/lead export before the external POST. Successful receipts are reused. Definite validation errors can be retried; unknown create outcomes remain pending/uncertain and must be reconciled before another creation. This favors duplicate prevention during timeout/crash; it does not claim transactional exactly-once delivery across Salesforce and PostgreSQL.

All CRM tables and connection lease RPC are unavailable to `anon`/`authenticated`, including encrypted columns. Normal clients receive only safe status/record metadata. Team invitation tokens are likewise private; membership assignments go through a validated server flow. Existing team UUID invitation links are replaced by fresh private token links; owners can obtain them in Team Settings.

## Database migrations

1. `supabase/migrations/20260909182227_salesforce_crm_export.sql`: `crm_connections`, `crm_oauth_states`, `crm_exports`, uniqueness/FKs, RLS/grants, service-only connection lease.
2. `supabase/migrations/20260909182317_crm_membership_integrity.sql`: protect profile/team identity fields, add missing `owner_uses_seat`, private `team_join_tokens`, service-only atomic invitation join with seat checks.

Migrations were prepared locally. Production schema/data was inspected read-only, not modified. Disposable SQL validation details appear in the final verification section.

## Required environment and app settings

See [Developer Edition guide](salesforce-development-testing.md) for the exact setup and 12-step procedure. Required server Salesforce values: `SALESFORCE_CLIENT_ID`, `SALESFORCE_CLIENT_SECRET`, `SALESFORCE_REDIRECT_URI`, `SALESFORCE_TOKEN_ENCRYPTION_KEY`; existing `NEXT_PUBLIC_APP_URL`, Supabase URL/publishable key, and `SUPABASE_SERVICE_ROLE_KEY` remain required. Optional login base defaults to `https://login.salesforce.com`, API version to `67.0`; production split-host cookie setting is `SALESFORCE_COOKIE_DOMAIN=openingsignal.com`.

Salesforce ECA requires `api refresh_token` scopes, secret for web-server and refresh flows, and PKCE. Full Access alone does not issue a refresh token. Local callback: `http://localhost:3000/api/integrations/salesforce/callback`. Start UI and customer API together: `cd frontend && npm ci && npm run dev -- --port 3000`.

## Security review findings

Fixed:

- **High: writable organization assignment.** Existing own-profile RLS allowed direct `team_id` changes; a client could select another team's CRM connection. Database triggers now protect membership and identity, and valid private invitations drive server-side assignments. Owner reassignment is also blocked for browser roles.
- **High: callback misrouting.** Existing OAuth middleware would redirect the production alias's Salesforce `code` to Supabase `/auth/callback`. Exact Salesforce callback exemptions and regression tests preserve separate authorization flows.
- **Credential telemetry risk.** Existing Sentry PII configuration could capture callback queries/cookies or token-exchange spans. Salesforce integration metadata is filtered before automatic telemetry delivery; explicit outcome logs contain identifiers/status only.
- **Schema-test mismatch caught during review.** Membership SQL originally tested UUID identities while live profiles/teams use text. The RPC and fixture were corrected and rerun against matching types.

Before production activation, owners should review existing membership records: protecting future writes cannot establish whether historical self-assigned memberships were legitimate. This task preserves existing membership data.

## Remaining limitations / out of scope

- Real ECA authorization, Salesforce record creation and browser link validation require the user's Developer Edition credentials and manual steps.
- Public `api.openingsignal.com` callback routing and production deployment are not performed. Split-host routing must preserve cookies and omit OAuth query strings from access logs.
- Requires an existing team and existing lead access; the guide provides a development-only fixture if needed. No new billing/entitlement system.
- Pending/uncertain exports require reconciliation after ambiguous remote outcomes. There is no automatic retry that risks duplicate creation.
- No imports, ongoing synchronization, automatic updates, webhooks, custom objects/fields/mapping UI, other CRM providers, or AppExchange packaging.
- Existing migrations assume an existing application schema. No full Supabase project bootstrap is introduced.

## Final verification

| Check | Result |
| --- | --- |
| Full unit suite (`npm test`) | 666 passed; includes 34 Salesforce backend tests and callback/telemetry regressions |
| Salesforce UI (`npm run test:salesforce-ui`) | 8 passed |
| TypeScript (`npm run typecheck -- --incremental false`) | Passed |
| Full ESLint (`npm run lint`) | Passed, 0 errors and 178 existing warnings |
| Disposable membership SQL | 16 passed |
| Disposable Salesforce SQL | 13 passed |
| Mocked browser smoke | 4 passed: connection rendering, one POST on immediate double-click, success/link, reload without re-create |
| Production build (`npm run build`) | Passed; both callback paths and Integrations page compiled |
| Built Next server HTTP checks | 6 passed: four unauthenticated actions return 401; both callback paths reject missing state with clean 303 redirect/cookie clearing |
| Live Developer Edition | Not run; requires credentials and manual authorization |
| Production migration/deployment/routing | Not applied |

The initial unmodified unit runner failed 13 modules because Node 22 could not resolve their extensionless TypeScript imports. Adding the already-installed `tsx` loader to the test command fixes that runner; no dependency was added. New checks use fixtures and mocked network responses, not live Salesforce or production data.

All work is in the david-owned isolated checkout `/home/clawd/salesforce-integration-20260909`, branch `codex/salesforce-integration-20260909`. Separate agent clones were used after the canonical repository's Git object permissions prevented a david-owned fetch. Canonical dirty files and runtime Git state were preserved. Changes are local commits, not pushed, merged, or deployed. The built-server HTTP checks used dummy credentials with an invalid Supabase hostname and made no authenticated external requests; the temporary server was stopped afterward. The production build used no live credentials.

## Changed files

The complete 42-file manifest is listed below. Python ingestion repository: no changes.


- `docs/salesforce-development-testing.md`
- `docs/salesforce-implementation-report.md`
- `docs/salesforce-security-review.md`
- `frontend/.env.example`
- `frontend/package.json`
- `frontend/scripts/test-salesforce-browser.cjs`
- `frontend/scripts/test-salesforce-schema.mjs`
- `frontend/scripts/test-team-membership.mjs`
- `frontend/src/app/api/integrations/salesforce/callback/route.ts`
- `frontend/src/app/api/integrations/salesforce/connect/route.ts`
- `frontend/src/app/api/integrations/salesforce/disconnect/route.ts`
- `frontend/src/app/api/integrations/salesforce/export/route.ts`
- `frontend/src/app/api/integrations/salesforce/status/route.ts`
- `frontend/src/app/api/teams/invite-code/route.ts`
- `frontend/src/app/api/teams/invite/route.ts`
- `frontend/src/app/api/teams/join/route.ts`
- `frontend/src/app/api/teams/members/[userId]/route.ts`
- `frontend/src/app/api/teams/route.ts`
- `frontend/src/app/integrations/salesforce/callback/route.ts`
- `frontend/src/app/settings/integrations/page.tsx`
- `frontend/src/components/RestaurantDetailPanel.tsx`
- `frontend/src/components/integrations/SalesforceExportButton.tsx`
- `frontend/src/components/integrations/SalesforceIntegration.tsx`
- `frontend/src/components/settings/SettingsPanel.tsx`
- `frontend/src/lib/oauth-signup-policy.test.ts`
- `frontend/src/lib/oauth-signup-policy.ts`
- `frontend/src/lib/salesforce-api.ts`
- `frontend/src/lib/salesforce-telemetry.test.ts`
- `frontend/src/lib/salesforce-telemetry.ts`
- `frontend/src/lib/salesforce/access.ts`
- `frontend/src/lib/salesforce/client.ts`
- `frontend/src/lib/salesforce/core.ts`
- `frontend/src/lib/salesforce/lead.ts`
- `frontend/src/lib/salesforce/salesforce.test.ts`
- `frontend/src/lib/salesforce/server.ts`
- `frontend/src/lib/salesforce/service.ts`
- `frontend/src/lib/salesforce/store.ts`
- `frontend/src/lib/sentry-config.ts`
- `frontend/src/lib/team-invitations.ts`
- `frontend/test/salesforce-ui.test.tsx`
- `supabase/migrations/20260909182227_salesforce_crm_export.sql`
- `supabase/migrations/20260909182317_crm_membership_integrity.sql`

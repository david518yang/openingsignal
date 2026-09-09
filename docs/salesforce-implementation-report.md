# Salesforce admin pilot implementation

The customer backend is Next.js 14 under `frontend/src/app/api`, in GitHub repository `david518yang/openingsignal`. The separate Python `openingsignal_backend` repository supplies ingestion/analysis, not the authenticated customer API. Both were inspected before implementation; no ingestion/scraper code is changed.

## Final scope

- Admin-only pilot, disabled by default: server `SALESFORCE_ADMIN_USER_IDS` allowlist + `SALESFORCE_PILOT_TEAM_ID`, with verified ownership. No new billing tier and no customer team enablement yet.
- Admin can connect the existing Salesforce ECA via authorization-code + S256 PKCE. Tokens/verifier encrypted at rest, state short-lived/single-use, callback browser-bound and reauthorized.
- Admin opens a published restaurant lead and exports it as a standard Salesforce Lead; the server constructs fields from canonical data. Durable PostgreSQL reservation/receipt prevents duplicate creates. Refresh is bounded and rotation-aware.
- Admin sees Integrations and Export controls. Ordinary users do not see Salesforce, including users with paid teams or writable admin-profile labels.
- Registered production callback `https://api.openingsignal.com/integrations/salesforce/callback` has a Next alias and a prepared callback-only Cloudflare Worker. Other API routes/hostname routing are not repointed.
- The current live callback returns 404. Runtime changes await the user's PR merge; code/config preparation is not a live deployment.

## Architecture and changed areas

Browser Supabase sessions send bearer auth. Server verifies `getUser`, uses server-only service role for CRM tables and user RLS for canonical lead reads. `teams.owner_id` and `profiles.user_id` are TEXT, team/lead IDs UUID. Existing customer leads are `restaurants_prod` with `restaurant_evidence_prod` website evidence; `/restaurantmap?id=<uuid>` is the lead link. Settings/drawer styling uses existing Tailwind/card/button conventions. Console/Sentry telemetry is filtered for OAuth secrets.

| Area | Files/directories |
| --- | --- |
| Server OAuth/export/auth/storage/mapping | `frontend/src/lib/salesforce/` |
| Five customer API endpoints | `frontend/src/app/api/integrations/salesforce/` |
| Registered callback alias | `frontend/src/app/integrations/salesforce/callback/route.ts` |
| Integrations page and controls | `frontend/src/app/settings/integrations/`, `frontend/src/components/integrations/` |
| Existing UI integration | `RestaurantDetailPanel.tsx`, `settings/SettingsPanel.tsx` |
| Browser contract | `frontend/src/lib/salesforce-api.ts` |
| Callback/Sentry protection | `oauth-signup-policy.ts`, `salesforce-telemetry.ts`, `sentry-config.ts` and tests |
| Database | `supabase/migrations/20260909182227_salesforce_crm_export.sql` |
| Production callback/config | `deploy/salesforce-callback/`, `deploy/salesforce-production.env.example` |
| Tests/examples/docs | `frontend/test/salesforce-ui.test.tsx`, `frontend/scripts/test-salesforce-*`, `frontend/.env.example`, this guide set |

Only one new migration remains: service-only `crm_connections`, `crm_oauth_states`, `crm_exports`, and the connection-lease RPC. Earlier proposed team membership migration/invitation rewrites were removed from the final diff because the fixed admin gate doesn't depend on editable membership. Existing Teams/billing behavior is preserved; future customer rollout needs its own entitlement/membership work.

## Flow and field mapping

Connect → verified pilot owner → DB state/PKCE + HttpOnly cookie → Salesforce login/consent → registered `api` callback → fixed proxy to Next → single-use state and pilot recheck → server token exchange/encryption → clean Connected UI.

Export → verified pilot owner → canonical visible restaurant under user RLS → existing receipt or unique reservation → Salesforce standard Lead create → persist returned ID → Exported UI/token-free record link. Repeat returns stored ID. No imports, polling sync, automatic updates or webhooks.

Company and required LastName use the restaurant name. Optional fields: Phone, Website, Street, City, State, PostalCode. Description contains the OpeningSignal link, operational status, opening estimate and concise brief (maximum 2,000 characters). No email/person FirstName/custom fields/other objects are exported.

## Setup, tests and deployment

See [Mac/VPS and production testing guide](salesforce-development-testing.md) for exact commands, ECA settings, environment, one migration, private pilot team setup, safe SQL readback, and browser duplicate/persistence steps. See [security review](salesforce-security-review.md) for boundaries.

Production configuration is staged in `deploy/salesforce-production.env.example`. Actual Salesforce Client ID/Secret and stable encryption key must be supplied privately to Next's server environment. No secrets have been committed. A VPS SSH tunnel can serve the private local app to a Mac browser before deployment, using an additional localhost Salesforce callback; normal website testing after merge needs no Mac checkout.

Verified on the VPS against the final admin pilot implementation:

| Check | Result |
| --- | --- |
| `npm test` | 672 passed, including 40 Salesforce backend tests |
| `npm run test:salesforce-routes` | 17 passed; real API handlers with mocked Supabase/Salesforce boundaries |
| `npm run test:salesforce-ui` | 9 passed, including hidden ordinary-user controls |
| `npm run test:salesforce-browser` | 4 Chromium checks passed: connected, loading/double click, success/link, persisted reload |
| `test-salesforce-schema.mjs` with disposable PGlite | 13 passed: service-only access, lease, composite FK, uniqueness |
| `npm run test:salesforce-callback` | 3 Worker tests passed |
| `npm run typecheck -- --incremental false` | Passed |
| `npm run build` | Passed; Salesforce API routes and public callback alias emitted |
| `npm run lint` | Passed: 0 errors, 181 existing warnings outside Salesforce code |

Independent security review found no remaining High/Critical issues in the admin-only scope. The final diff restores existing Teams routes and does not introduce customer licensing or change billing.

Production deployment and real Developer Edition authorization are not yet verified. The merge, server secrets, pilot team/config and public callback deployment are prerequisites for the documented live test. Automated tests use mocked Salesforce and do not prove a real Salesforce record was created.

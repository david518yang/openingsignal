# Salesforce admin pilot security review

Final rollout: server allowlist + one explicitly configured admin-owned pilot team. There is no customer/paid-Team entitlement yet, and no profile or billing field grants CRM access. Earlier proposed membership/invitation rewrites were removed from the final pilot diff.

## Findings and controls

- Authenticated Supabase `getUser` validation precedes every noncallback action. The verified user UUID must be in `SALESFORCE_ADMIN_USER_IDS`, and the server verifies ownership of `SALESFORCE_PILOT_TEAM_ID`. Normal users receive disabled status and 403 for actions, even if they change their profile tier/team. Callback rechecks allowlist, configured team and current owner.
- A pilot admin bypasses billing only; canonical lead reads use the authenticated user's Supabase client/RLS and require published `display_eligible=true`. Client fields/organization identifiers cannot select a connection or Salesforce payload.
- OAuth uses random state and browser binding, a ten-minute lifetime, atomic single-use consumption, S256 PKCE and backend client secret. The binding cookie is HttpOnly, SameSite=Lax and Secure in production, scoped to openingsignal.com for the split-host callback.
- AES-256-GCM protects tokens and verifier with team-bound authenticated data. All CRM tables and connection-lock RPC are service-only; status responses project safe metadata explicitly.
- HTTPS Salesforce hosts are validated, redirects are rejected, and outbound API requests have 15-second timeouts. Identity comes from Salesforce's trusted token response identity URL. Tokens never enter frontend responses or redirect URLs.
- A unique team/connection/lead receipt reserves the export before remote creation. A 120-second lease serializes connection operations; hosted routes specify a 60-second maximum. Pending/uncertain outcomes never automatically retry creation. Invalid sessions refresh/persist rotated tokens/retry once.
- Exact callback exemptions fix a preexisting middleware rule that would have redirected Salesforce codes into Supabase sign-in. Sentry filtering excludes Salesforce request/callback/HTTP telemetry; explicit new logs use safe identifiers/outcomes.
- The callback-only Cloudflare Worker has a fixed HTTPS host/path/destination, forwards only code/state/error and one binding cookie, and preserves upstream redirects/cookie clearing. It rejects unrelated paths/methods, has a timeout and no request logging. Workers observability and public preview URLs are disabled.

## Review result and deployment conditions

Independent review found no remaining High/Critical issue in this admin-pilot scope. Worker tests passed independently. API/SQL/UI and final build results are in `salesforce-implementation-report.md`.

No migration, environment activation, Worker deployment or live routing change occurs before the user's merge. After merge, deploy the reviewed SHA, set the pilot/secret environment, verify the proxy reaches that same app, and omit callback queries from infrastructure logging before real authorization.

This gate must not be broadened to ordinary customers without a server-verified license and trustworthy membership model. The existing writable profile membership is intentionally not used. Existing team invitation/billing behavior remains unchanged. Disconnect deletes local credentials rather than revoking the Salesforce grant. Unknown remote-create outcomes require reconciliation. Real Developer Edition authorization/export remains a separate manual test requiring credentials.

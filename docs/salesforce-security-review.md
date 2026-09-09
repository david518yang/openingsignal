# Salesforce V1 security review

Reviewed the Next.js Salesforce routes and isolated client/service/store implementation, CRM migrations, team authorization dependency, callback middleware, and telemetry filtering. No production credentials were used or production schema changed.

## Findings fixed during implementation

- **High: browser-controlled team membership.** Existing own-profile INSERT/UPDATE permissions allowed assigning `profiles.team_id`, undermining CRM tenant authorization. The membership migration blocks direct client membership/identity changes and team owner/id reassignment. Server-side joining now requires a private, random invitation token; team UUIDs are not accepted as invitation credentials. The service-only join RPC locks membership and seat allocation. Existing owner-controlled member removal remains available through a scoped server write.
- **High: Salesforce OAuth code misrouting.** Existing OAuth middleware redirected generic `?code=` returns to Supabase sign-in. Exact Salesforce callback path exemptions preserve Salesforce's callback handler and prevent sending its code to Supabase. Root added regression coverage for both callback paths.
- **High: OAuth data in telemetry.** Existing Sentry request/trace capture could include callback query/cookie metadata and OAuth HTTP spans. Root added filtering for Salesforce callbacks, integration requests, OAuth endpoints, and Salesforce hosts, with regression tests. New integration application logs contain explicit safe metadata only.
- **Integration compatibility:** Identity now comes from the validated `id` URL in Salesforce's authenticated token response, avoiding an unnecessary userinfo call or extra OAuth identity scope. Membership RPC and SQL fixtures use the actual existing TEXT user/owner identity columns.

## Reviewed controls

- Authenticated Supabase `getUser` validation precedes CRM actions. Team ID is derived from owner/profile membership on the server. Connect and disconnect require the team owner; callback rechecks ownership. Lead export/status apply the existing plan gate and user-scoped published-lead query.
- OAuth uses random state and browser binding, a ten-minute lifetime, atomic single-use state consumption, S256 PKCE, and a backend client secret. A HttpOnly, SameSite=Lax binding cookie is Secure on HTTPS. Redirect destination is configured and contains only a safe outcome code.
- Access/refresh tokens and PKCE verifier use AES-256-GCM with team-bound authenticated data. CRM tables have RLS enabled and revoke all public/anonymous/authenticated grants. API responses contain safe connection/export metadata only.
- Salesforce hosts require HTTPS and the Salesforce domain suffix; credentials, ports, unexpected paths and redirects are rejected. Outbound calls have 15-second timeouts. Tokens are sent only in request headers or form bodies.
- Export reservation has a database uniqueness rule plus a tenant-matching composite foreign key. A connection lease serializes refresh/export/reconnect/disconnect. Duplicate exported receipts are reused. Pending or ambiguous results never automatically repeat the remote create call.
- Invalid sessions refresh once, persist rotated tokens, and retry once. Refresh rejection marks reconnect required. Validation errors are allowlisted, not reflected raw Salesforce response bodies.
- Disconnect erases local credentials while preserving connection identity and receipts; reconnect to another Salesforce org is rejected to prevent silently resetting duplicate history.

## Executed verification

- Membership SQL harness: **16 passed** in disposable PGlite/PostgreSQL, using existing TEXT identity column types. Covers forged membership/identity, private invite table and RPC denial, valid join, repeated join, seat capacity and revoked link.
- CRM SQL harness: **13 passed** in disposable PGlite/PostgreSQL. Covers anonymous/authenticated table and RPC denial, service-role access, connection lease exclusion, cross-team receipt rejection and duplicate uniqueness.
- Membership TypeScript typecheck and focused ESLint: passed.
- Final combined validation: 666 unit tests (including 34 Salesforce backend tests), 8 UI tests, 4 browser checks, and 6 built-server HTTP checks passed; TypeScript, lint and production build passed. See the implementation report for scope and commands.

## Remaining limits

- This is an implementation review with mocked Salesforce and disposable database checks, not a completed live Developer Edition OAuth/export test.
- Apply both migrations before enabling CRM. Existing memberships are retained; owners should confirm their current member list before production activation because historical self-assignment was possible. Old team-UUID invitation links must be replaced by newly generated links.
- Ambiguous Salesforce creates remain pending/uncertain until an operator reconciles them. This deliberately protects against duplicates; there is no automatic reconciliation or exactly-once distributed transaction.
- Disconnect removes OpeningSignal's credentials; Salesforce-side revocation is not part of V1.
- Hosting/access logs are outside application Sentry filtering. Configure deployed infrastructure to omit callback query strings and credentials from logs.

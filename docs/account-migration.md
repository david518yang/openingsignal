# Account migration

Customer link: https://www.openingsignal.com/migrate

The customer creates the new login with Google or email, enters the old email,
then opens the verification email. The link completes the switch automatically
and opens `/restaurantmap` using the new login. No demo or second confirmation
is required. In a browser without the new login session, the link first asks the
customer to sign in with the new email, then continues automatically. Opening the
link never creates a session for someone who has only access to the old inbox.
Paid accounts already signed in receive a Switch account action. The new account
must have a confirmed email and no existing billing or team membership.

## What moves

The database transaction moves the plan tier, subscription status and Stripe IDs,
billing dates, both ZIP arrays, unlimited ZIP access, enrichment tier and usage,
profile preferences, map access, and team ownership/membership. The old profile
loses billing, map access, team membership and newsletter delivery. Saved leads,
CRM integrations and historical activity are outside this profile/billing transfer.
Stripe's customer contact email is unchanged; billing IDs remain the same.

Only a verified Auth email may receive a transfer link. The link lasts 30 minutes,
is bound to the signed-in new account, and is stored as a SHA-256 digest. Database
row locks serialize claims. The audit row saves both profiles before any change.
A completed transfer is idempotent. A trigger prevents delayed billing writes from
reattaching the transferred customer/subscription to the old profile.

## Release gate

David must approve the prod migration before deployment:
`supabase/migrations/20261016170649_verified_account_migration.sql`.
Apply only that file, in a transaction. Do not run all historical migrations.
The app fails closed until the migration exists. Keep the SQL change if rolling
back the app: it protects already-transferred accounts from old billing writes.
Rolling back the application would restore the old unverified transfer endpoint,
so disable that endpoint before reverting application code.

Required configuration: existing Supabase service-role and Resend credentials,
plus a verified `RESEND_FROM_EMAIL`. `NEXT_PUBLIC_APP_URL` must resolve to the
customer app. Apply the SQL, require green `verify/vps`, `Vercel`, `e2e/vps`, then
merge and verify the deployed Google callback and confirmation flow.

## Verification

Run `scripts/verify` for TypeScript, lint, API authorization, routing and rendered
UI checks. Run `supabase/tests/account_migration.sql` only in an empty temporary
Postgres database. It tests exact billing/ZIP preservation, source deactivation,
retries, competing claims, wrong recipients, expiration, occupied destinations,
team ownership and delayed billing writes. Local SQL tests use the prod column
types but do not exercise prod notification triggers or send customer email.

The actual customer must complete Google sign-in and old-email verification.
Do not create a replacement Auth user manually or transfer billing before proof.

# Analytics collection contract

The browser sends a shared sanitized event context to Mixpanel, GA4, Vercel Analytics and the first-party engagement endpoint. The event database feeds the admin Customer behavior dashboard.

## Accuracy fixes

- Mixpanel browser SDK pinned to 2.83.0 with the lockfile updated; explicit event collection and masked map replay sampling.
- A tab session survives reload and expires after 30 minutes without a tracked action. Session Started is generated once per session, including after an idle gap; it is not a count of page loads. Storage-blocked browsers retain an in-memory identity for the document lifetime.
- Anonymous Mixpanel identity is preserved until an actual sign-out/account switch. Initial page/landing events wait for auth resolution. Authenticated profiles add plan/admin traits for segmentation.
- Each browser event has a UUID, reused as Mixpanel `$insert_id` and the database primary key. All destinations receive `analytics_session_id`, `analytics_version=2`, and environment context. Existing checkout `session_id` properties cannot overwrite the analytics session.
- Database uploads preserve the auth token from event creation, preventing account changes from assigning queued actions to another user. Network/429/5xx failures retry up to three attempts; duplicate IDs are ignored. The in-memory queue is bounded at 200 events; batch payloads are capped below the keepalive request size limit. Delivery remains best effort across tab close, blockers, or prolonged offline use.
- Persist all page views and key signup, pricing, onboarding, search, sort, filter, lead, contact, save and pipeline events. Reopening an already-open lead does not add another Lead Viewed event.
- Lead Saved / Unsaved and Pipeline Stage Changed happen only after successful API completion. Lead View Ended reports elapsed panel-open time, not verified attention time; do not call it active engagement duration.
- First-touch attribution is stored separately as `first_touch_*` event properties. Current-visit UTM values remain separate. Newsletter/Google landing classifiers inspect the actual visit rather than inherited campaign storage; Bing CPC is not Google Ads.
- App newsletter landings no longer mark the most recently sent newsletter as clicked without evidence identifying that exact send.
- Mixpanel callbacks have a 1.5-second ceiling so analytics cannot hang signup/navigation. Checkout/webhook tracking waits for a bounded delivery callback and uses stable IDs for checkout creation and subscription-creation retries. Subscription Created includes trials and is not a paid-invoice event.

## Privacy and access

Event URL properties strip query strings/fragments. Raw emails, phone values, authentication tokens, search text, link text, and nested object values are excluded from general event properties. Intent is retained as link kind, host, lead ID and search length/result count. Explicit Mixpanel People profiles still use the signed-in email to support account lookup. Replay text and inputs are masked.

Production-domain tracking is enabled by default. Localhost and previews do not emit events unless `NEXT_PUBLIC_ANALYTICS_ENABLED=true` is explicitly set with isolated test destinations. `false` disables the wrapper. Mixpanel opt-out stops the wrapper's fan-out as well.

The ingestion endpoint derives user identity from a verified bearer token, rejects invalid bearer tokens, bounds payloads, checks same-origin browser requests, sanitizes again on the server, and constrains client timestamps to the preceding day / one-minute future tolerance. Public anonymous analytics remains client-reported telemetry, not an authorization or billing source.

Apply `supabase/migrations/20260927150702_analytics_privacy_and_query_index.sql` before or with the release: it removes anon/authenticated access from engagement tables/views, uses invoker security for views, retains service-role access, and adds a reporting index. No schema column change is needed for retry IDs. This was verified with the original schema and migration in an isolated PostgreSQL-compatible PGlite instance, including duplicate insert and role-access checks. Production data was read only during this work.

## Verification

From `frontend`:

```sh
npm run typecheck
node --import tsx --test src/lib/analytics-core.test.ts src/lib/analytics-accuracy.test.ts
node --experimental-test-module-mocks --import ./test/register.mjs --import tsx --test test/analytics-delivery.test.mjs test/analytics-events-route.test.mjs
npm run build
```

Tests cover session reload/timeout, blocked storage, campaign classification, privacy, malformed input, identity spoofing, idempotent retry, auth changes while queued, SDK transport fields and absent callbacks. Paired admin changes provide measured customer activity, ordered session funnels, explicit legacy coverage and user timelines.

After deployment, inspect a real customer event in Mixpanel and the database: expect matching event ID and analytics session, version 2, an authenticated user ID, and sanitized URLs. Check that reloading retains one session, a successful save records once, a failed save records no success, and the admin dashboard reports updated tracking coverage. Do not generate test traffic in the production project to inflate this check.

References: [JavaScript SDK](https://docs.mixpanel.com/docs/tracking-methods/sdks/javascript), [Session Replay](https://docs.mixpanel.com/docs/tracking-methods/sdks/javascript/javascript-replay), [Supabase upsert](https://supabase.com/docs/reference/javascript/upsert).

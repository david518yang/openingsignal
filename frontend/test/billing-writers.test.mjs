// Billing columns on profiles are pinned for user-JWT callers by the
// protect_billing_columns trigger. Every route that legitimately writes one
// must do it through the service-role client, after its own checks.
import assert from 'node:assert/strict';
import { test, mock, beforeEach } from 'node:test';
import { NextRequest } from 'next/server.js';
import { fakeSupabase, writes } from './fixtures/fake-supabase.mjs';

process.env.STRIPE_REGIONAL_MONTHLY_PRICE_ID = 'price_regional';

process.env.STRIPE_MAX_LEGACY_PRICE_IDS = 'price_legacy_max';

delete process.env.MIXPANEL_TOKEN;

delete process.env.NEXT_PUBLIC_MIXPANEL_TOKEN;

let log;
let profile;
let checkoutSession;
let subscription;
let stripeUpdates;
let ownsTeam;
let joinOutcome;
let memberCount;

const respond = (q) => {
  if (q.table === 'join_team') return { data: joinOutcome, error: null };

  if (q.table === 'profiles' && q.op === 'select') {
    if (q.filters['not.user_id'] !== undefined) return { data: null, count: memberCount, error: null };

    return { data: profile, error: null };
  }

  if (q.table === 'profiles') {
    Object.assign(profile, q.payload);

    return { data: q.op === 'upsert' ? { ...profile } : [{ user_id: 'user-1' }], error: null };
  }

  if (q.table === 'teams' && q.filters.owner_id) {
    return ownsTeam ? { data: { id: 'team-1', name: 'Crew', owner_id: 'user-1', seat_count: 5 }, error: null } : { data: null, error: { code: 'PGRST116' } };
  }

  if (q.table === 'teams') return { data: { id: 'team-1', owner_id: 'owner', seat_count: 5 }, error: null };

  return { data: null, error: null };
};

mock.module('server-only', { namedExports: {} });

mock.module('@/lib/supabase-server', { namedExports: {
  createServerClient: () => fakeSupabase('user', log, respond),
  createServiceRoleClient: () => fakeSupabase('service', log, respond),
} });

mock.module('@/lib/stripe', { namedExports: { getStripe: () => ({
  checkout: { sessions: {
    retrieve: async () => checkoutSession,
    create: async () => ({ id: 'cs_new', url: 'https://checkout.stripe.test' }),
  } },
  subscriptions: { retrieve: async () => subscription, update: async (id, body) => { stripeUpdates.push(body);

 return {}; } },
  customers: {
    create: async () => ({ id: 'cus_new' }),
    retrieve: async () => ({ id: 'cus_1' }),
    update: async (id, body) => { stripeUpdates.push(body);

 return {}; },
  },
}) } });

mock.module('@/lib/resend', { namedExports: { getResendClient: () => null } });

mock.module('@sentry/nextjs', { namedExports: { captureException: () => {} } });

mock.module('@/lib/marketing-events', { namedExports: { recordMarketingLeadEvent: async () => {} } });

mock.module('@/lib/checkout-eligibility-server', { namedExports: {
  resolveCheckoutEligibility: async () => ({ allowed: true, trialAllowed: false, demoSignup: false }),
} });

mock.module('@/lib/referral-server', { namedExports: {
  attributeReferralToUser: async () => {},
  getReferralByToken: async () => null,
} });

const { POST: createCheckout } = await import('../src/app/api/stripe/create-checkout-session/route.ts');
const { POST: confirmCheckout } = await import('../src/app/api/stripe/confirm-checkout-session/route.ts');
const { POST: survey } = await import('../src/app/api/onboarding/survey/route.ts');
const { POST: saveNotifications } = await import('../src/app/api/users/notification-preferences/route.ts');
const { POST: joinTeam } = await import('../src/app/api/teams/join/route.ts');
const { POST: invite } = await import('../src/app/api/teams/invite/route.ts');
const { PATCH: renameTeam } = await import('../src/app/api/teams/settings/route.ts');
const { GET: readTeam } = await import('../src/app/api/teams/route.ts');
const { DELETE: removeMember } = await import('../src/app/api/teams/members/[userId]/route.ts');
const { syncProfileFromCheckout } = await import('../src/lib/stripe-checkout-sync.ts');
const { POST: updateZipcodes } = await import('../src/app/api/users/update-zipcodes/route.ts');
const { metroZips } = await import('../src/lib/metros.ts');

const request = (path, body, method = 'POST') => new NextRequest(`https://www.openingsignal.com${path}`, {
  method, headers: { authorization: 'Bearer valid', 'Content-Type': 'application/json' }, body: JSON.stringify(body),
});

const profileWrites = () => writes(log).filter((q) => q.table === 'profiles');

const quiet = async (fn) => {
  const saved = [console.error, console.warn, console.log];
  console.error = console.warn = console.log = () => {};

  try { return await fn(); } finally { [console.error, console.warn, console.log] = saved; }
};

const activeSub = (id = 'sub_new', price = 'price_regional') => ({
  id, status: 'active', customer: 'cus_1', metadata: { tier: 'pro' }, trial_end: null,
  items: { data: [{ price: { id: price, recurring: { interval: 'month' } }, quantity: 1 }] },
});

beforeEach(() => {
  log = [];
  stripeUpdates = [];
  ownsTeam = false;
  joinOutcome = 'joined';
  memberCount = 0;
  profile = { user_id: 'user-1', stripe_customer_id: null, stripe_subscription_id: null, tier: 'free', subscription_status: 'inactive' };
  subscription = activeSub();
  checkoutSession = {
    id: 'cs_1', status: 'complete', payment_status: 'paid', customer: 'cus_1', subscription: 'sub_new',
    metadata: { supabase_user_id: 'user-1', tier: 'pro' }, client_reference_id: 'user-1',
  };
});

test('create-checkout-session stores the new Stripe customer with the service role', async () => {
  const res = await quiet(() => createCheckout(request('/api/stripe/create-checkout-session', { tier: 'max' })));
  assert.equal(res.status, 200);
  const [write] = profileWrites();
  assert.equal(write.client, 'service');
  assert.deepEqual(write.payload, { stripe_customer_id: 'cus_new' });
  assert.deepEqual(write.filters, { user_id: 'user-1' });
});

test('create-checkout-session refuses National: it is sold only in Enterprise', async () => {
  const res = await quiet(() => createCheckout(request('/api/stripe/create-checkout-session', { tier: 'national' })));
  assert.equal(res.status, 400);
  assert.deepEqual(profileWrites(), []);
});

test('confirm-checkout-session takes the tier from the subscription price, not metadata', async () => {
  const res = await quiet(() => confirmCheckout(request('/api/stripe/confirm-checkout-session', { session_id: 'cs_1' })));
  assert.deepEqual(await res.json(), { confirmed: true, tier: 'regional', redirect: '/onboarding/survey' });
  const [write] = profileWrites();
  assert.equal(write.client, 'service');
  assert.equal(write.payload.tier, 'regional');
  assert.equal(write.payload.subscription_cancel_at, null);
  assert.equal(write.payload.map_access_granted_at, undefined, 'in-app checkout stays behind the newsletter gate');
});

test('confirm-checkout-session keeps a legacy Max price on max', async () => {
  subscription = activeSub('sub_new', 'price_legacy_max');
  const res = await quiet(() => confirmCheckout(request('/api/stripe/confirm-checkout-session', { session_id: 'cs_1' })));
  assert.deepEqual(await res.json(), { confirmed: true, tier: 'max', redirect: '/onboarding/survey' });
  assert.equal(profileWrites()[0].payload.tier, 'max');
});

test('confirm-checkout-session writes nothing for an unconfirmed session', async () => {
  subscription = { ...activeSub(), status: 'incomplete' };
  const res = await quiet(() => confirmCheckout(request('/api/stripe/confirm-checkout-session', { session_id: 'cs_1' })));
  assert.deepEqual(await res.json(), { confirmed: false, tier: null });
  assert.deepEqual(profileWrites(), []);
});

test('confirm-checkout-session never overwrites a different current subscription', async () => {
  profile = { ...profile, stripe_subscription_id: 'sub_other' };
  const res = await quiet(() => confirmCheckout(request('/api/stripe/confirm-checkout-session', { session_id: 'cs_1' })));
  assert.deepEqual(await res.json(), { confirmed: false, tier: null });
  assert.deepEqual(profileWrites(), []);
});

test('Matt Regional trial saves Stripe billing before the survey, then opens the map with the survey ZIPs', async () => {
  profile.utm_source = 'demo';
  subscription = { ...activeSub(), status: 'trialing', trial_end: 1900000000 };
  checkoutSession.payment_status = 'no_payment_required';
  const confirmed = await quiet(() => confirmCheckout(request('/api/stripe/confirm-checkout-session', { session_id: 'cs_1' })));
  assert.deepEqual(await confirmed.json(), { confirmed: true, tier: 'regional', redirect: '/onboarding/survey' });
  assert.equal(profile.stripe_customer_id, 'cus_1');
  assert.equal(profile.stripe_subscription_id, 'sub_new');
  assert.equal(profile.subscription_status, 'trialing');
  assert.equal(profile.trial_end_at, new Date(1900000000000).toISOString());
  assert.equal(profile.map_access_granted_at, undefined);

  const saved = await quiet(() => survey(request('/api/onboarding/survey', {
    company_name: 'Acme', industry: 'hvac', zipcodes: ['02108', '90012', '02108'],
  })));

  const body = await saved.json();
  assert.equal(saved.status, 200);
  assert.equal(body.redirect, '/restaurantmap');
  assert.deepEqual(profile.zipcodes, ['02108', '90012']);
  assert.ok(profile.map_access_granted_at);
  assert.ok(profileWrites().filter(q => q.payload.map_access_granted_at).every(q => q.client === 'service'));
});

test('Matt signup cannot complete the survey before Stripe checkout', async () => {
  profile.utm_source = 'demo';

  const res = await quiet(() => survey(request('/api/onboarding/survey', {
    company_name: 'Acme', industry: 'hvac', zipcodes: ['02108'],
    plan: 'max', subscription_status: 'trialing', source: 'direct_checkout_survey',
  })));

  assert.equal(res.status, 403);
  assert.deepEqual(profileWrites(), []);
});

test('Pro opens the map after the survey: Pro has no newsletter', async () => {
  for (const state of [
    { tier: 'pro', subscription_status: 'trialing', utm_source: 'demo' },
    { tier: 'pro', subscription_status: 'active', utm_source: null },
  ]) {
    log = [];
    profile = { user_id: 'user-1', ...state };
    const res = await quiet(() => survey(request('/api/onboarding/survey', { company_name: 'Acme', industry: 'hvac', zipcodes: ['90012'] })));
    assert.equal(res.status, 200);
    assert.equal((await res.json()).redirect, '/restaurantmap');
    const stamps = profileWrites().filter(q => q.payload.map_access_granted_at);
    assert.ok(stamps.length > 0 && stamps.every(q => q.client === 'service'));
  }
});

test('paid Max and non-demo Max trials keep the newsletter gate after the survey', async () => {
  for (const state of [
    { tier: 'max', subscription_status: 'active', utm_source: 'demo' },
    { tier: 'max', subscription_status: 'trialing', utm_source: 'referral' },
  ]) {
    log = [];
    profile = { user_id: 'user-1', ...state };
    const res = await quiet(() => survey(request('/api/onboarding/survey', { company_name: 'Acme', industry: 'hvac', zipcodes: ['90012'] })));
    assert.equal(res.status, 200);
    assert.equal((await res.json()).redirect, '/welcome');
    assert.ok(profileWrites().every(q => !q.payload.map_access_granted_at));
  }
});

test('checkout confirmation rejects another user checkout before billing writes', async () => {
  checkoutSession = { ...checkoutSession, metadata: { supabase_user_id: 'someone-else' }, client_reference_id: 'someone-else' };
  const res = await quiet(() => confirmCheckout(request('/api/stripe/confirm-checkout-session', { session_id: 'cs_1' })));
  assert.equal(res.status, 403);
  assert.deepEqual(profileWrites(), []);
});

test('direct checkout link stamps map access only when it is missing', async () => {
  const snapshot = {
    checkoutSessionId: 'cs_1', customerId: 'cus_1', subscriptionId: 'sub_new', customerEmail: 'u@example.com',
    customerName: null, tier: 'max', billingCycle: 'monthly', subscriptionStatus: 'active',
    isPaid: true, isActiveSubscription: true, trialEndAt: null,
  };

  await quiet(() => syncProfileFromCheckout({ userId: 'user-1', userEmail: 'u@example.com', snapshot, grantUnlimitedZipcodes: true }));
  const stamp = profileWrites().find((q) => q.payload.map_access_granted_at);
  assert.equal(stamp.client, 'service');
  assert.deepEqual(stamp.filters, { user_id: 'user-1', map_access_granted_at: null });
  assert.equal(profileWrites()[0].payload.subscription_cancel_at, null);
});

test('survey stamps direct-checkout map access with the service role', async () => {
  profile = { ...profile, unlimited_zipcodes: true };
  const res = await quiet(() => survey(request('/api/onboarding/survey', { company_name: 'Acme', industry: 'hvac', zipcodes: ['90012'] })));
  assert.equal(res.status, 200);
  const stamp = profileWrites().find((q) => q.client === 'service' && q.payload.map_access_granted_at);
  assert.deepEqual(stamp.filters, { user_id: 'user-1' });
});

test('teams/join refuses a user with direct plan access', async () => {
  profile = { ...profile, tier: 'pro', subscription_status: 'active' };
  const res = await quiet(() => joinTeam(request('/api/teams/join', { teamId: 'team-1' })));
  assert.equal(res.status, 400);
  assert.deepEqual(profileWrites(), []);
});

test('teams/join joins through the locked database function, with the service role', async () => {
  const res = await quiet(() => joinTeam(request('/api/teams/join', { teamId: 'team-1' })));
  assert.equal(res.status, 200);
  const joins = log.filter((q) => q.table === 'join_team');
  assert.deepEqual(joins.map((q) => [q.client, q.payload]), [
    ['service', { p_team_id: 'team-1', p_user_id: 'user-1', p_email: 'u@example.com' }],
  ]);
  assert.deepEqual(writes(log), []);
});

test('teams/join refuses every answer except joined', async () => {
  for (const [outcome, status, message] of [
    ['team_full', 400, /No seats available/],
    ['already_in_team', 400, /already a member/],
    ['team_not_found', 500, /Failed to join/],
    [null, 500, /Failed to join/],
  ]) {
    joinOutcome = outcome;
    const res = await quiet(() => joinTeam(request('/api/teams/join', { teamId: 'team-1' })));
    assert.equal(res.status, status, String(outcome));
    assert.match((await res.json()).error, message);
  }
});

test('the team routes ask only for columns that prod has', async () => {
  ownsTeam = true;
  await quiet(() => readTeam(request('/api/teams', undefined, 'GET')));
  await quiet(() => joinTeam(request('/api/teams/join', { teamId: 'team-1' })));
  const columns = log.filter((q) => q.table === 'teams').flatMap((q) => q.columns.split(',').map((c) => c.trim()));
  const onProd = ['id', 'name', 'owner_id', 'seat_count', 'stripe_subscription_id', 'stripe_customer_id', 'created_at', 'updated_at', 'members_emails'];
  assert.ok(columns.length > 0);
  assert.deepEqual(columns.filter((c) => !onProd.includes(c)), []);
});

test('the owner sees the members and the seats, read with the service role', async () => {
  ownsTeam = true;
  memberCount = 2;
  const { team } = await (await quiet(() => readTeam(request('/api/teams', undefined, 'GET')))).json();
  assert.deepEqual([team.seatCount, team.seatsUsed, team.seatsAvailable], [5, 2, 3]);
  const lists = log.filter((q) => q.table === 'profiles' && q.filters.team_id === 'team-1');
  assert.ok(lists.length === 2 && lists.every((q) => q.client === 'service'));
});

test('an owner changes the team name only, through the service role', async () => {
  ownsTeam = true;
  const rename = await quiet(() => renameTeam(request('/api/teams/settings', { name: ' New ', seat_count: 99 }, 'PATCH')));
  assert.equal(rename.status, 200);
  const invited = await quiet(() => invite(request('/api/teams/invite', { teamName: 'New', emails: [], seat_count: 99 })));
  assert.equal(invited.status, 200);
  const teamWrites = writes(log).filter((q) => q.table === 'teams');
  assert.equal(teamWrites.length, 2);
  assert.ok(teamWrites.every((q) => q.client === 'service' && q.filters.id === 'team-1' && q.payload.name === 'New' && !('seat_count' in q.payload)));
});

test('a person who owns no team changes nothing', async () => {
  const rename = await quiet(() => renameTeam(request('/api/teams/settings', { name: 'Mine' }, 'PATCH')));
  const invited = await quiet(() => invite(request('/api/teams/invite', { teamName: 'Mine', emails: [] })));
  assert.deepEqual([rename.status, invited.status], [403, 403]);
  assert.deepEqual(writes(log), []);
});

test('an owner cannot invite more people than there are free seats', async () => {
  ownsTeam = true;
  memberCount = 4;
  const res = await quiet(() => invite(request('/api/teams/invite', { teamName: 'Crew', emails: ['a@example.com', 'b@example.com'] })));
  assert.equal(res.status, 400);
  assert.match((await res.json()).error, /Only 1 seats/);
});

test('team owner removes a member with the service role', async () => {
  ownsTeam = true;
  profile = { user_id: 'member', team_id: 'team-1' };
  const res = await quiet(() => removeMember(request('/api/teams/members/member', null, 'DELETE'), { params: Promise.resolve({ userId: 'member' }) }));
  assert.equal(res.status, 200);
  const [write] = profileWrites();
  assert.equal(write.client, 'service');
  assert.deepEqual(write.payload, { team_id: null });
  assert.deepEqual(write.filters, { user_id: 'member', team_id: 'team-1' });
});

const BOSTON = metroZips('ma-boston');
const CHICAGO = metroZips('il-cook-county');
const surveyBody = (extra) => ({ company_name: 'Acme', industry: 'hvac', ...extra });

test('Local survey: one metro expands to its ZIPs and opens the map', async () => {
  profile = { user_id: 'user-1', tier: 'local', subscription_status: 'active' };
  const res = await quiet(() => survey(request('/api/onboarding/survey', surveyBody({ metroIds: ['ma-boston'] }))));
  assert.equal(res.status, 200);
  assert.equal((await res.json()).redirect, '/restaurantmap');
  assert.deepEqual(profile.zipcodes, [...BOSTON]);
});

test('Local survey keeps the ZIPs the user left ticked', async () => {
  profile = { user_id: 'user-1', tier: 'local', subscription_status: 'active' };
  const res = await quiet(() => survey(request('/api/onboarding/survey', surveyBody({ metroIds: ['ma-boston'], zipcodes: BOSTON.slice(0, 3) }))));
  assert.equal(res.status, 200);
  assert.deepEqual(profile.zipcodes, BOSTON.slice(0, 3));
});

test('Local survey refuses a second metro, by metro or by ZIP', async () => {
  for (const body of [
    surveyBody({ metroIds: ['ma-boston', 'il-cook-county'] }),
    surveyBody({ zipcodes: [BOSTON[0], CHICAGO[0]] }),
    surveyBody({ metroIds: ['ma-boston', 'il-cook-county'], zipcodes: [BOSTON[0]] }),
  ]) {
    log = [];
    profile = { user_id: 'user-1', tier: 'local', subscription_status: 'active' };
    const res = await quiet(() => survey(request('/api/onboarding/survey', body)));
    assert.equal(res.status, 400);
    assert.equal((await res.json()).code, 'METRO_LIMIT_REACHED');
    assert.deepEqual(profileWrites(), []);
  }
});

test('Local survey refuses ZIPs outside the picked metros or outside every metro', async () => {
  for (const body of [
    surveyBody({ metroIds: ['ma-boston'], zipcodes: [BOSTON[0], CHICAGO[0]] }),
    surveyBody({ zipcodes: [BOSTON[0], '99999'] }),
  ]) {
    log = [];
    profile = { user_id: 'user-1', tier: 'local', subscription_status: 'active' };
    const res = await quiet(() => survey(request('/api/onboarding/survey', body)));
    assert.equal(res.status, 400);
    assert.equal((await res.json()).code, 'ZIP_OUTSIDE_METROS');
    assert.deepEqual(profileWrites(), []);
  }
});

test('Regional survey allows 5 metros and refuses 6', async () => {
  const six = ['ma-boston', 'il-cook-county', 'wa-king-county', 'az-phoenix', 'co-denver-metro', 'or-portland'];
  profile = { user_id: 'user-1', tier: 'regional', subscription_status: 'active' };
  const five = await quiet(() => survey(request('/api/onboarding/survey', surveyBody({ metroIds: six.slice(0, 5) }))));
  assert.equal(five.status, 200);

  log = [];
  profile = { user_id: 'user-1', tier: 'regional', subscription_status: 'active' };
  const sixRes = await quiet(() => survey(request('/api/onboarding/survey', surveyBody({ metroIds: six }))));
  assert.equal(sixRes.status, 400);
  assert.equal((await sixRes.json()).code, 'METRO_LIMIT_REACHED');
});

test('old Pro survey keeps the 30-ZIP cap and ignores metros', async () => {
  profile = { user_id: 'user-1', tier: 'pro', subscription_status: 'active' };
  const res = await quiet(() => survey(request('/api/onboarding/survey', surveyBody({ zipcodes: [BOSTON[0], CHICAGO[0]] }))));
  assert.equal(res.status, 200);

  log = [];
  profile = { user_id: 'user-1', tier: 'pro', subscription_status: 'active' };
  const over = await quiet(() => survey(request('/api/onboarding/survey', surveyBody({ zipcodes: BOSTON.slice(0, 31) }))));
  assert.equal(over.status, 400);
});

test('update-zipcodes: Local lifetime blocks a metro swap but allows ZIPs of its metro', async () => {
  const held = BOSTON.slice(0, 3);
  profile = { user_id: 'user-1', tier: 'local', subscription_status: 'active', zipcodes: held, total_zips: held };
  const swap = await quiet(() => updateZipcodes(request('/api/users/update-zipcodes', { zipcodes: [CHICAGO[0]] })));
  assert.equal(swap.status, 400);
  assert.equal((await swap.json()).code, 'METRO_LIMIT_REACHED');
  assert.deepEqual(profileWrites(), []);

  const outside = await quiet(() => updateZipcodes(request('/api/users/update-zipcodes', { zipcodes: [...held, '99999'] })));
  assert.equal((await outside.json()).code, 'ZIP_OUTSIDE_METROS');

  const grow = await quiet(() => updateZipcodes(request('/api/users/update-zipcodes', { zipcodes: BOSTON.slice(1, 8) })));
  assert.equal(grow.status, 200);
  assert.deepEqual(profile.zipcodes, BOSTON.slice(1, 8));
  assert.deepEqual([...profile.total_zips].sort(), BOSTON.slice(0, 8));
});

test('only the service role writes zipcodes and total_zips: they decide what a metro plan reads', async () => {
  profile = { user_id: 'user-1', tier: 'local', subscription_status: 'active' };
  await quiet(() => survey(request('/api/onboarding/survey', surveyBody({ metroIds: ['ma-boston'], zipcodes: BOSTON.slice(0, 3) }))));
  await quiet(() => updateZipcodes(request('/api/users/update-zipcodes', { zipcodes: BOSTON.slice(0, 4) })));
  const zipWrites = profileWrites().filter((q) => 'zipcodes' in q.payload || 'total_zips' in q.payload);
  assert.equal(zipWrites.length, 2);

  for (const write of zipWrites) {
    assert.equal(write.client, 'service');
    assert.equal(write.payload.user_id, 'user-1');
    assert.ok(write.payload.total_zips.length >= 3);
  }
});

test('an older plan with two metros picks one for Local, once', async () => {
  const held = [...BOSTON.slice(0, 3), ...CHICAGO.slice(0, 2)];

  const local = () => ({ user_id: 'user-1', tier: 'local', subscription_status: 'active', zipcodes: held, total_zips: held });

  const saves = {
    survey: (zipcodes) => survey(request('/api/onboarding/survey', surveyBody({ zipcodes }))),
    update: (zipcodes) => updateZipcodes(request('/api/users/update-zipcodes', { zipcodes })),
  };

  for (const [name, save] of Object.entries(saves)) {
    profile = local();
    assert.equal((await quiet(() => save([CHICAGO[0]]))).status, 200, name);
    assert.deepEqual([...profile.total_zips].sort(), CHICAGO.slice(0, 2), name);
    assert.equal((await quiet(() => save([BOSTON[0]]))).status, 400, `${name}: back to the first metro`);
    assert.deepEqual(profile.zipcodes, [CHICAGO[0]], name);
  }
});

test('a Local plan keeps its metro cap in a team that is not Enterprise', async () => {
  const held = BOSTON.slice(0, 3);
  profile = { user_id: 'user-1', tier: 'local', subscription_status: 'active', team_id: 'team-1', zipcodes: held, total_zips: held };
  const swap = await quiet(() => updateZipcodes(request('/api/users/update-zipcodes', { zipcodes: [CHICAGO[0]] })));
  assert.equal((await swap.json()).code, 'METRO_LIMIT_REACHED');
});

test('update-zipcodes: National holds any ZIPs', async () => {
  profile = { user_id: 'user-1', tier: 'national', subscription_status: 'active', zipcodes: [], total_zips: [] };
  const res = await quiet(() => updateZipcodes(request('/api/users/update-zipcodes', { zipcodes: [...BOSTON, ...CHICAGO, '99999'] })));
  assert.equal(res.status, 200);
});

test('Max saves at most 100 ZIPs on both routes, even with unlimited_zipcodes set', async () => {
  const zips = Array.from({ length: 101 }, (_, i) => String(10001 + i));

  const saves = [
    (zipcodes) => updateZipcodes(request('/api/users/update-zipcodes', { zipcodes })),
    (zipcodes) => survey(request('/api/onboarding/survey', surveyBody({ zipcodes }))),
  ];

  for (const unlimited_zipcodes of [false, true]) {
    for (const save of saves) {
      const reset = () => {
        log = [];
        profile = { user_id: 'user-1', tier: 'max', subscription_status: 'active', unlimited_zipcodes, zipcodes: [], total_zips: [] };
      };

      reset();
      assert.equal((await quiet(() => save(zips))).status, 400);
      assert.deepEqual(profileWrites(), []);

      reset();
      assert.equal((await quiet(() => save(zips.slice(0, 100)))).status, 200);
      assert.equal(profile.zipcodes.length, 100);
    }
  }
});

test('survey accepts no ZIPs for National only', async () => {
  profile = { user_id: 'user-1', tier: 'national', subscription_status: 'active' };
  const ok = await quiet(() => survey(request('/api/onboarding/survey', surveyBody({}))));
  assert.equal(ok.status, 200);
  assert.equal((await ok.json()).redirect, '/restaurantmap');
  assert.deepEqual(profile.zipcodes, []);
  assert.ok(profileWrites().every((q) => !('unlimited_zipcodes' in (q.payload ?? {}))));

  for (const tier of ['local', 'regional', 'pro']) {
    log = [];
    profile = { user_id: 'user-1', tier, subscription_status: 'active' };
    const res = await quiet(() => survey(request('/api/onboarding/survey', surveyBody({}))));
    assert.equal(res.status, 400, tier);
    assert.deepEqual(profileWrites(), [], tier);
  }
});

test('no route writes profiles with the user token: the database refuses it', async () => {
  await quiet(() => survey(request('/api/onboarding/survey', {
    company_name: 'Acme', industry: 'hvac', zipcodes: ['90012'],
    operator_types_wanted: ['independent'], service_styles_wanted: ['fast_casual'],
  })));

  const saved = await quiet(() => saveNotifications(request('/api/users/notification-preferences', {
    cadences: { morning_lead_brief: false }, email: 'other@example.com', tier: 'admin',
  })));

  assert.equal(saved.status, 200);
  const writes = profileWrites();
  assert.ok(writes.length >= 3);
  assert.deepEqual(writes.filter((q) => q.client !== 'service'), []);

  // The body cannot choose the address or any other column.
  const { payload } = writes.at(-1);
  assert.deepEqual(Object.keys(payload).sort(), ['email', 'notification_preferences', 'notification_preferences_completed_at', 'user_id']);
  assert.equal(payload.email, 'u@example.com');
  assert.equal(payload.notification_preferences.cadences.morning_lead_brief, false);
});

// Billing columns on profiles are pinned for user-JWT callers by the
// protect_billing_columns trigger. Every route that legitimately writes one
// must do it through the service-role client, after its own checks.
import assert from 'node:assert/strict';
import { test, mock, beforeEach } from 'node:test';
import { NextRequest } from 'next/server.js';
import { fakeSupabase, writes } from './fixtures/fake-supabase.mjs';

process.env.STRIPE_MAX_MONTHLY_PRICE_ID = 'price_max';
delete process.env.MIXPANEL_TOKEN;
delete process.env.NEXT_PUBLIC_MIXPANEL_TOKEN;

let log;
let profile;
let checkoutSession;
let subscription;
let stripeUpdates;
let ownsTeam;

const respond = (q) => {
  if (q.table === 'profiles' && q.op === 'select') {
    if (q.filters['not.user_id'] !== undefined) return { data: null, count: 0, error: null };
    return { data: profile, error: null };
  }
  if (q.table === 'profiles') return { data: [{ user_id: 'user-1' }], error: null };
  if (q.table === 'teams' && q.filters.owner_id) {
    return ownsTeam ? { data: { id: 'team-1', owner_id: 'user-1' }, error: null } : { data: null, error: { code: 'PGRST116' } };
  }
  if (q.table === 'teams') return { data: { id: 'team-1', owner_id: 'owner', seat_count: 5, owner_uses_seat: false }, error: null };
  return { data: null, error: null };
};

mock.module('@/lib/supabase-server', { namedExports: {
  createServerClient: () => fakeSupabase('user', log, respond),
  createServiceRoleClient: () => fakeSupabase('service', log, respond),
} });
mock.module('@/lib/stripe', { namedExports: { getStripe: () => ({
  checkout: { sessions: {
    retrieve: async () => checkoutSession,
    create: async () => ({ id: 'cs_new', url: 'https://checkout.stripe.test' }),
  } },
  subscriptions: { retrieve: async () => subscription, update: async (id, body) => { stripeUpdates.push(body); return {}; } },
  customers: {
    create: async () => ({ id: 'cus_new' }),
    retrieve: async () => ({ id: 'cus_1' }),
    update: async (id, body) => { stripeUpdates.push(body); return {}; },
  },
}) } });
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
const { POST: joinTeam } = await import('../src/app/api/teams/join/route.ts');
const { DELETE: removeMember } = await import('../src/app/api/teams/members/[userId]/route.ts');
const { syncProfileFromCheckout } = await import('../src/lib/stripe-checkout-sync.ts');

const request = (path, body, method = 'POST') => new NextRequest(`https://www.openingsignal.com${path}`, {
  method, headers: { authorization: 'Bearer valid', 'Content-Type': 'application/json' }, body: JSON.stringify(body),
});
const profileWrites = () => writes(log).filter((q) => q.table === 'profiles');
const quiet = async (fn) => {
  const saved = [console.error, console.warn, console.log];
  console.error = console.warn = console.log = () => {};
  try { return await fn(); } finally { [console.error, console.warn, console.log] = saved; }
};
const activeSub = (id = 'sub_new') => ({
  id, status: 'active', customer: 'cus_1', metadata: { tier: 'pro' }, trial_end: null,
  items: { data: [{ price: { id: 'price_max', recurring: { interval: 'month' } }, quantity: 1 }] },
});

beforeEach(() => {
  log = [];
  stripeUpdates = [];
  ownsTeam = false;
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

test('confirm-checkout-session takes the tier from the subscription price, not metadata', async () => {
  const res = await quiet(() => confirmCheckout(request('/api/stripe/confirm-checkout-session', { session_id: 'cs_1' })));
  assert.deepEqual(await res.json(), { confirmed: true, tier: 'max' });
  const [write] = profileWrites();
  assert.equal(write.client, 'service');
  assert.equal(write.payload.tier, 'max');
  assert.equal(write.payload.subscription_cancel_at, null);
  assert.equal(write.payload.map_access_granted_at, undefined, 'in-app checkout stays behind the newsletter gate');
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
  const userWrites = profileWrites().filter((q) => q.client === 'user');
  assert.ok(userWrites.every((q) => !('map_access_granted_at' in q.payload)));
  const stamp = profileWrites().find((q) => q.client === 'service' && q.payload.map_access_granted_at);
  assert.deepEqual(stamp.filters, { user_id: 'user-1' });
});

test('teams/join refuses a user with direct plan access', async () => {
  profile = { ...profile, tier: 'pro', subscription_status: 'active' };
  const res = await quiet(() => joinTeam(request('/api/teams/join', { teamId: 'team-1' })));
  assert.equal(res.status, 400);
  assert.deepEqual(profileWrites(), []);
});

test('teams/join links the profile with the service role', async () => {
  const res = await quiet(() => joinTeam(request('/api/teams/join', { teamId: 'team-1' })));
  assert.equal(res.status, 200);
  const [write] = profileWrites();
  assert.equal(write.client, 'service');
  assert.deepEqual(write.payload, { team_id: 'team-1' });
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

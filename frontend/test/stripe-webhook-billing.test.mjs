import assert from 'node:assert/strict';
import { test, mock, beforeEach } from 'node:test';
import { NextRequest } from 'next/server.js';
import { fakeSupabase, writes } from './fixtures/fake-supabase.mjs';

process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test';

process.env.STRIPE_MAX_MONTHLY_PRICE_ID = 'price_max';

process.env.NEXT_PUBLIC_STRIPE_TEAM_MONTHLY_PRICE_ID = 'price_team';

delete process.env.MIXPANEL_TOKEN;

delete process.env.NEXT_PUBLIC_MIXPANEL_TOKEN;

let log;
let subs;
let listed;
let profileRows;
let profileWriteError;
let teamsError;

const sub = (id, status, price = 'price_max') => ({
  id, status, customer: 'cus_1', metadata: {}, trial_end: null,
  items: { data: [{ price: { id: price, recurring: { interval: 'month' } }, quantity: 5 }] },
});

const respond = (q) => {
  if (q.table === 'profiles' && q.op === 'select') return { data: profileRows, error: null };

  if (q.table === 'profiles') return { data: profileWriteError ? null : [{ user_id: 'user-1' }], error: profileWriteError };

  if (q.table === 'teams') return teamsError ? { data: null, error: teamsError } : { data: { id: 'team-1' }, error: null };

  return { data: null, error: null };
};

mock.module('@/lib/supabase-server', { namedExports: {
  createServerClient: () => fakeSupabase('user', log, respond),
  createServiceRoleClient: () => fakeSupabase('service', log, respond),
} });

mock.module('@/lib/stripe', { namedExports: { getStripe: () => ({
  webhooks: { constructEvent: (payload) => JSON.parse(payload) },
  subscriptions: {
    retrieve: async (id) => subs[id],
    list: async () => ({ data: listed }),
    update: async () => ({}),
  },
  customers: { update: async () => ({}) },
}) } });

mock.module('@sentry/nextjs', { namedExports: { captureException: () => {} } });

mock.module('@/lib/openclaw-notifications', { namedExports: { notifyCheckoutCompleted: async () => [] } });

mock.module('@/lib/referral-server', { namedExports: {
  claimReferrerReward: async () => false,
  clearReferrerRewardClaim: async () => {},
  markReferralActiveSubscription: async () => null,
  markReferralFreeTrial: async () => null,
} });

const { POST } = await import('../src/app/api/stripe/webhook/route.ts');

function send(type, object) {
  return POST(new NextRequest('https://www.openingsignal.com/api/stripe/webhook', {
    method: 'POST', headers: { 'stripe-signature': 'sig' },
    body: JSON.stringify({ id: 'evt_1', type, created: 1, data: { object } }),
  }));
}

const profileWrites = () => writes(log).filter((q) => q.table === 'profiles');

const quiet = async (fn) => {
  const saved = [console.error, console.warn, console.log];
  console.error = console.warn = console.log = () => {};

  try { return await fn(); } finally { [console.error, console.warn, console.log] = saved; }
};

beforeEach(() => {
  log = [];
  subs = {};
  listed = [];
  profileRows = [{ user_id: 'user-1', stripe_subscription_id: 'sub_cur' }];
  profileWriteError = null;
  teamsError = null;
});

test('a deletion for an older subscription never clears the current one', async () => {
  listed = [sub('sub_old', 'canceled'), sub('sub_cur', 'active')];
  const res = await quiet(() => send('customer.subscription.deleted', sub('sub_old', 'canceled')));
  assert.equal(res.status, 200);
  assert.deepEqual(profileWrites(), []);
});

test('a deletion is skipped while Stripe lists another live subscription', async () => {
  listed = [sub('sub_cur', 'canceled'), sub('sub_other', 'active')];
  const res = await quiet(() => send('customer.subscription.deleted', sub('sub_cur', 'canceled')));
  assert.equal(res.status, 200);
  assert.deepEqual(profileWrites(), []);
});

test('a downgrade of the current subscription applies even when the profile still names an old one', async () => {
  // Stripe, not the profile, decides: a stale profile id must not keep a non-payer's access.
  profileRows = [{ user_id: 'user-1', stripe_subscription_id: 'sub_old' }];
  listed = [sub('sub_cur', 'canceled')];
  await quiet(() => send('customer.subscription.deleted', sub('sub_cur', 'canceled')));
  assert.equal(profileWrites()[0]?.payload.tier, 'free');
});

test('a real deletion writes canceled so the customer can buy again', async () => {
  listed = [sub('sub_cur', 'canceled')];
  await quiet(() => send('customer.subscription.deleted', sub('sub_cur', 'canceled')));
  const [write] = profileWrites();
  assert.equal(write.client, 'service');
  assert.deepEqual(write.filters, { stripe_customer_id: 'cus_1' });
  assert.equal(write.payload.subscription_status, 'canceled');
  assert.equal(write.payload.tier, 'free');
  assert.equal(write.payload.stripe_subscription_id, null);
});

test('a stale update cannot downgrade the current subscription', async () => {
  subs.sub_old = sub('sub_old', 'canceled');
  listed = [sub('sub_old', 'canceled'), sub('sub_cur', 'active')];
  await quiet(() => send('customer.subscription.updated', { id: 'sub_old' }));
  assert.deepEqual(profileWrites(), []);
});

test('an active update grants paid access and clears a manual expiry', async () => {
  subs.sub_cur = sub('sub_cur', 'active');
  await quiet(() => send('customer.subscription.updated', { id: 'sub_cur' }));
  const [write] = profileWrites();
  assert.equal(write.payload.tier, 'max');
  assert.equal(write.payload.subscription_cancel_at, null);
});

test('team deletion resolves the plan from prices and leaves members own billing alone', async () => {
  listed = [];
  profileRows = [{ user_id: 'owner', stripe_subscription_id: 'sub_team' }];
  await quiet(() => send('customer.subscription.deleted', sub('sub_team', 'canceled', 'price_team')));
  const [members, owner] = profileWrites();
  assert.deepEqual(members.filters, { team_id: 'team-1' });
  assert.deepEqual(members.payload, { team_id: null });
  assert.deepEqual(owner.filters, { stripe_customer_id: 'cus_1' });
  assert.equal(owner.payload.subscription_status, 'canceled');
});

const session = { id: 'cs_1', customer: 'cus_1', subscription: 'sub_cur', metadata: { supabase_user_id: 'user-1' } };

test('checkout activation that fails to write asks Stripe to retry', async () => {
  subs.sub_cur = sub('sub_cur', 'active');
  profileWriteError = { message: 'connection reset' };
  const res = await quiet(() => send('checkout.session.completed', session));
  assert.equal(res.status, 500);
});

test('checkout activation for a migrated account is acknowledged', async () => {
  subs.sub_cur = sub('sub_cur', 'active');
  profileWriteError = { message: 'Billing belongs to a migrated account' };
  const res = await quiet(() => send('checkout.session.completed', session));
  assert.equal(res.status, 200);
});

test('checkout activation grants access, clears a manual expiry, and fails when the team is not created', async () => {
  subs.sub_cur = sub('sub_cur', 'active');
  await quiet(() => send('checkout.session.completed', session));
  assert.equal(profileWrites()[0].payload.subscription_cancel_at, null);

  log = [];
  subs.sub_cur = sub('sub_cur', 'active', 'price_team');
  teamsError = { message: 'teams down' };
  const res = await quiet(() => send('checkout.session.completed', session));
  assert.equal(res.status, 500);
});

import assert from 'node:assert/strict';
import { test, mock, beforeEach, afterEach } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const effects = [];
const redirects = [];
const requests = [];
let session;
let params;
const originalFetch = globalThis.fetch;
const router = { push: path => redirects.push(path), replace: path => redirects.push(path) };

mock.module('react', { defaultExport: React, namedExports: { ...React, useEffect: fn => effects.push(fn) } });

mock.module('next/navigation', { namedExports: {
  useRouter: () => router,
  useSearchParams: () => params,
} });

mock.module('@/lib/supabase-client', { namedExports: {
  getSupabaseClient: () => ({ auth: { getSession: async () => ({ data: { session } }) } }),
} });

mock.module('@/lib/mixpanel', { namedExports: { trackEvent() {} } });

const { default: CheckoutSuccessPage } = await import('../src/app/checkout/success/page.tsx');

beforeEach(() => {
  effects.length = redirects.length = requests.length = 0;
  session = { access_token: 'signed-in-user-token' };
  params = new URLSearchParams({ session_id: 'cs_test_123' });
});

afterEach(() => { globalThis.fetch = originalFetch; });

test('checkout return keeps auth and waits for saved Stripe confirmation before onboarding', async () => {
  let finishConfirmation;
  globalThis.fetch = async (url, init) => {
    requests.push({ url, ...init });

    return new Promise(resolve => { finishConfirmation = resolve; });
  };

  const html = renderToStaticMarkup(React.createElement(CheckoutSuccessPage));
  assert.doesNotMatch(html, /next few days|first newsletter/);
  effects[0]();
  await new Promise(setImmediate);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].url, '/api/stripe/confirm-checkout-session');
  assert.equal(requests[0].headers.Authorization, 'Bearer signed-in-user-token');
  assert.deepEqual(JSON.parse(requests[0].body), { session_id: 'cs_test_123' });
  assert.deepEqual(redirects, []);

  finishConfirmation(Response.json({ confirmed: true, tier: 'max', redirect: '/onboarding/survey' }));
  await new Promise(setImmediate);
  assert.deepEqual(redirects, ['/onboarding/survey']);
});

test('lost auth returns through sign-in with the same checkout session', async () => {
  session = null;
  globalThis.fetch = async () => { throw new Error('must sign in first'); };

  renderToStaticMarkup(React.createElement(CheckoutSuccessPage));
  effects[0]();
  await new Promise(setImmediate);
  const destination = new URL(redirects[0], 'https://www.openingsignal.com');
  assert.equal(destination.pathname, '/sign-in');
  assert.equal(destination.searchParams.get('next'), '/checkout/success?session_id=cs_test_123');
});

test('an invalid checkout return cannot start onboarding', async () => {
  params = new URLSearchParams();
  renderToStaticMarkup(React.createElement(CheckoutSuccessPage));
  effects[0]();
  await new Promise(setImmediate);
  assert.deepEqual(redirects, ['/pricing']);
});

test('an expired token preserves checkout context for sign-in', async () => {
  globalThis.fetch = async () => Response.json({ error: 'Unauthorized' }, { status: 401 });
  renderToStaticMarkup(React.createElement(CheckoutSuccessPage));
  effects[0]();
  await new Promise(setImmediate);
  const destination = new URL(redirects[0], 'https://www.openingsignal.com');
  assert.equal(destination.pathname, '/sign-in');
  assert.equal(destination.searchParams.get('next'), '/checkout/success?session_id=cs_test_123');
});

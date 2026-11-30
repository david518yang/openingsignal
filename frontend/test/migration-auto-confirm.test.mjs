import assert from 'node:assert/strict';
import { test, mock } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const effects = [];
const redirects = [];
let session = { access_token: 'new-account-session' };

mock.module('react', { defaultExport: React, namedExports: { ...React, useEffect: fn => effects.push(fn) } });

mock.module('next/navigation', { namedExports: { useRouter: () => ({ replace: path => redirects.push(path) }) } });

mock.module('@/lib/supabase-client', { namedExports: { getSupabaseClient: () => ({ auth: { getSession: async () => ({ data: { session } }) } }) } });

const { MigrationTransferForm } = await import('../src/components/migration-transfer-form.tsx');

test('opening verification submits once, uses the new session, and opens the map only after success', async () => {
  const originalFetch = globalThis.fetch;
  const storageDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  const requests = [], removed = [];
  let status = 200;
  const token = 'a'.repeat(64);

  try {
    Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: { removeItem: key => removed.push(key) } });
    globalThis.fetch = async (url, init) => {
      requests.push({ url, ...init });

      return Response.json(status === 200 ? { success: true } : { error: 'Wrong account or expired link' }, { status });
    };

    renderToStaticMarkup(React.createElement(MigrationTransferForm, { verificationToken: token }));
    effects[0]();
    effects[0](); // Strict Mode must not send a second confirmation.
    await new Promise(setImmediate);
    assert.equal(requests.length, 1);
    assert.equal(requests[0].url, '/api/migrate/confirm');
    assert.equal(requests[0].method, 'POST');
    assert.equal(requests[0].headers.Authorization, 'Bearer new-account-session');
    assert.deepEqual(JSON.parse(requests[0].body), { token });
    assert.deepEqual(redirects, ['/restaurantmap']);
    assert.deepEqual(removed, ['os_migration_token']);

    status = 403;
    effects.length = 0;
    renderToStaticMarkup(React.createElement(MigrationTransferForm, { verificationToken: token }));
    effects[0]();
    await new Promise(setImmediate);
    assert.equal(redirects.length, 1, 'a rejected confirmation must not open the map');
    assert.equal(removed.length, 1, 'keep the token so the correct new account can sign in');

    session = null;
    effects.length = 0;
    renderToStaticMarkup(React.createElement(MigrationTransferForm, { verificationToken: token }));
    effects[0]();
    await new Promise(setImmediate);
    assert.equal(requests.length, 2, 'a link alone cannot impersonate the new login');
    assert.equal(redirects.length, 1);
  } finally {
    globalThis.fetch = originalFetch;

    if (storageDescriptor) Object.defineProperty(globalThis, 'sessionStorage', storageDescriptor);
    else delete globalThis.sessionStorage;
  }
});

test('new login automatically sends to the remembered old email without a form submission', async () => {
  const originalFetch = globalThis.fetch;
  const storageDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const requests = [];

  try {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => null, setItem() {} } });
    session = { access_token: 'new-account-session', user: { id: 'new-id', email: 'new@example.com' } };
    globalThis.fetch = async (url, init) => {
      requests.push({ url, ...init });

      return Response.json({ sent: true });
    };

    effects.length = 0;
    renderToStaticMarkup(React.createElement(MigrationTransferForm, { sourceEmail: 'old@example.com', destinationEmail: 'new@example.com' }));
    effects[0](); effects[0]();
    await new Promise(setImmediate);
    assert.equal(requests.length, 1);
    assert.equal(requests[0].url, '/api/migrate/transfer');
    assert.equal(requests[0].headers.Authorization, 'Bearer new-account-session');
    assert.deepEqual(JSON.parse(requests[0].body), { email: 'old@example.com' });
    session.user.email = 'another@example.com';
    effects.length = 0;
    renderToStaticMarkup(React.createElement(MigrationTransferForm, { sourceEmail: 'old@example.com', destinationEmail: 'new@example.com' }));
    effects[0]();
    await new Promise(setImmediate);
    assert.equal(requests.length, 1, 'a session changed in another tab must not send to an undisplayed destination');
  } finally {
    globalThis.fetch = originalFetch;

    if (storageDescriptor) Object.defineProperty(globalThis, 'localStorage', storageDescriptor);
    else delete globalThis.localStorage;
  }
});

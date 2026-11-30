import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rememberMigrationSource, readMigrationSource, clearMigrationSource, sendMigrationLink } from '../src/lib/migration-flow.ts';

test('source hint survives a new tab and apex/www, expires, and never contains a session', () => {
  const descriptors = Object.fromEntries(['window', 'document', 'localStorage'].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  let cookie = '', attributes = '';

  try {
    Object.defineProperty(globalThis, 'window', { configurable: true, value: { location: { hostname: 'openingsignal.com', protocol: 'https:' } } });
    Object.defineProperty(globalThis, 'document', { configurable: true, value: {
      get cookie() { return cookie; }, set cookie(value) { attributes = value; cookie = value.split(';')[0]; },
    } });
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { removeItem() {} } });
    rememberMigrationSource('old-id', 'OLD@example.com');
    assert.match(attributes, /Domain=openingsignal.com/);
    assert.match(attributes, /Secure/);
    assert.doesNotMatch(decodeURIComponent(cookie), /access_token|refresh_token/);
    window.location.hostname = 'www.openingsignal.com';
    assert.equal(readMigrationSource().email, 'old@example.com');
    clearMigrationSource();
    assert.equal(readMigrationSource(), null);
    cookie = 'os_migration_source_v1=' + encodeURIComponent(JSON.stringify({ userId: 'old', email: 'old@example.com', expiresAt: Date.now() - 1 }));
    assert.equal(readMigrationSource(), null);
    cookie = 'os_migration_source_v1=invalid-json';
    assert.equal(readMigrationSource(), null);
    Object.defineProperty(globalThis, 'document', { configurable: true, value: { get cookie() { return ''; }, set cookie(_) {} } });
    assert.throws(() => rememberMigrationSource('old', 'old@example.com'), /Allow cookies/);
  } finally {
    for (const [key, descriptor] of Object.entries(descriptors)) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }
});

test('automatic email sends use the new session, dedupe remounts/reloads, and retry failures', async () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const originalFetch = globalThis.fetch;
  let stored = null;
  const requests = [];
  let fail = false;

  try {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
      getItem: () => stored, setItem: (_, value) => { stored = value; }, removeItem: () => { stored = null; },
    } });
    globalThis.fetch = async (url, init) => {
      requests.push({ url, ...init });
      await new Promise(setImmediate);

      return Response.json(fail ? { error: "Couldn't send the link. Try again." } : { sent: true }, { status: fail ? 503 : 200 });
    };

    await Promise.all([
      sendMigrationLink('old@example.com', 'new-id', 'new-token'),
      sendMigrationLink('old@example.com', 'new-id', 'new-token'),
    ]);
    assert.equal(requests.length, 1);
    assert.equal(requests[0].headers.Authorization, 'Bearer new-token');
    assert.deepEqual(JSON.parse(requests[0].body), { email: 'old@example.com' });
    await sendMigrationLink('old@example.com', 'new-id', 'new-token');
    assert.equal(requests.length, 1, 'reload reuses a successful send within link validity');
    fail = true;
    await assert.rejects(sendMigrationLink('old@example.com', 'different-id', 'other-token'), /Couldn't send/);
    assert.equal(JSON.parse(stored).key, 'old@example.com:new-id', 'failed sends do not get cached');
    fail = false;
    await sendMigrationLink('old@example.com', 'different-id', 'other-token');
    assert.equal(requests.length, 3);
    stored = JSON.stringify({ key: 'old@example.com:different-id', expiresAt: Date.now() - 1 });
    await sendMigrationLink('old@example.com', 'different-id', 'other-token');
    assert.equal(requests.length, 4, 'expired receipts allow a fresh email');
  } finally {
    globalThis.fetch = originalFetch;

    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else delete globalThis.localStorage;
  }
});

test('old-account sign-in return survives a Site URL callback and is consumed once', async () => {
  const { rememberMigrationRecovery, consumeMigrationRecovery } = await import('../src/lib/migration-flow.ts');
  const descriptors = Object.fromEntries(['window', 'document'].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  let cookie = '', attributes = '';

  try {
    Object.defineProperty(globalThis, 'window', { configurable: true, value: { location: { hostname: 'openingsignal.com', protocol: 'https:' } } });
    Object.defineProperty(globalThis, 'document', { configurable: true, value: {
      get cookie() { return cookie; }, set cookie(value) { attributes = value; cookie = value.split(';')[0]; },
    } });
    assert.equal(consumeMigrationRecovery(), false);
    rememberMigrationRecovery();
    assert.match(attributes, /Domain=openingsignal.com/);
    window.location.hostname = 'www.openingsignal.com';
    assert.equal(consumeMigrationRecovery(), true);
    assert.equal(consumeMigrationRecovery(), false);
  } finally {
    for (const [key, descriptor] of Object.entries(descriptors)) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }
});

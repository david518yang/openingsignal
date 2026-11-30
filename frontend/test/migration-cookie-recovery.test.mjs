import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  readOAuthSignupUnlock, readReusableSignupUnlockFromClient, captureSignUpUnlockFromWindow,
} from '../src/lib/signup-access.ts';

test('a new callback tab keeps migration access and routing using the shared cookie', () => {
  const saved = new Map(['window', 'document', 'sessionStorage', 'localStorage'].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  const storage = new Map();
  const sessionStorage = { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) };

  try {
    Object.defineProperty(globalThis, 'window', { configurable: true, value: { location: { pathname: '/auth/callback', search: '?code=example', protocol: 'https:', hostname: 'www.openingsignal.com' } } });
    Object.defineProperty(globalThis, 'document', { configurable: true, value: { cookie: 'os_oauth_unlock=migration' } });
    Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: sessionStorage });
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => null } });
    assert.equal(readOAuthSignupUnlock(), 'migration');
    assert.equal(readReusableSignupUnlockFromClient(), 'migration');
    assert.equal(captureSignUpUnlockFromWindow(), 'migration');
    storage.set('os_signup_unlock', 'demo');
    assert.equal(readOAuthSignupUnlock(), 'migration', 'stale tab state cannot replace the current shared flow');
    globalThis.document.cookie = '';
    storage.clear();
    assert.equal(readOAuthSignupUnlock(), null, 'ordinary new sign-in gains no permission');
  } finally {
    for (const [key, descriptor] of saved) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NextRequest } from 'next/server.js';
import { middleware } from '../src/middleware.ts';
import { OAUTH_SIGNUP_BLOCKED_HREF } from '../src/lib/oauth-guard-client.ts';

test('cold rejected signup stays gated and only migration visitors recover to migration', () => {
  assert.equal(OAUTH_SIGNUP_BLOCKED_HREF, '/sign-in?error=oauth_signup_blocked');
  const cold = middleware(new NextRequest('https://www.openingsignal.com' + OAUTH_SIGNUP_BLOCKED_HREF));
  assert.equal(cold.headers.get('location'), null);
  assert.equal(cold.cookies.get('os_oauth_unlock'), undefined);

  const response = middleware(new NextRequest('https://www.openingsignal.com' + OAUTH_SIGNUP_BLOCKED_HREF, {
    headers: { cookie: 'os_oauth_unlock=migration' },
  }));

  assert.equal(response.headers.get('location'), 'https://www.openingsignal.com/migrate');
});

test('migration entry establishes signup access before any client effect', () => {
  const response = middleware(new NextRequest('https://www.openingsignal.com/migrate'));
  const cookie = response.cookies.get('os_oauth_unlock');
  assert.equal(cookie?.value, 'migration');
  assert.equal(cookie?.domain, 'openingsignal.com');
  assert.equal(cookie?.secure, true);
  assert.equal(cookie?.sameSite, 'lax');
});

test('OAuth Site URL fallback carries migration into the callback', () => {
  const response = middleware(new NextRequest('https://openingsignal.com/?code=example', {
    headers: { cookie: 'os_oauth_unlock=migration' },
  }));

  const target = new URL(response.headers.get('location'));
  assert.equal(target.pathname, '/auth/callback');
  assert.equal(target.searchParams.get('unlock'), 'migration');
  assert.equal(target.searchParams.get('code'), 'example');
});

test('ordinary sign-in remains gated and preview cookies remain host scoped', () => {
  const plain = middleware(new NextRequest('https://www.openingsignal.com/sign-in'));
  assert.equal(plain.cookies.get('os_oauth_unlock'), undefined);
  const preview = middleware(new NextRequest('https://preview.vercel.app/migrate'));
  assert.equal(preview.cookies.get('os_oauth_unlock')?.domain, undefined);
});

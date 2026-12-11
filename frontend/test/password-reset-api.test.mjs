import assert from 'node:assert/strict';
import { test, mock } from 'node:test';
import { NextRequest } from 'next/server.js';

let emails = [];
let linkCalls = [];
const knownEmail = 'owner@example.com';

const admin = {
  auth: { admin: { generateLink: async (args) => {
    linkCalls.push(args);

    if (args.email !== knownEmail) return { data: { properties: null, user: null }, error: { message: 'User not found' } };

    return { data: { properties: { hashed_token: 'abc123hash' }, user: { id: 'u1' } }, error: null };
  } } },
};

mock.module('@/lib/supabase-server', { namedExports: {
  createServerClient: () => { throw new Error('not used'); },
  createServiceRoleClient: () => admin,
} });

mock.module('@/lib/resend', { namedExports: { getResendClient: () => ({ emails: { send: async (mail) => {
  emails.push(mail);

  return { error: null };
} } }) } });

const { POST } = await import('../src/app/api/auth/password-reset/route.ts');
const { buildPasswordResetUrl, passwordProblem } = await import('../src/lib/password-reset.ts');

function request(body) {
  return new NextRequest('https://www.openingsignal.com/api/auth/password-reset', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
}

test('rejects a malformed email without calling Supabase', async () => {
  const res = await POST(request({ email: 'not-an-email' }));
  assert.equal(res.status, 400);
  assert.equal(linkCalls.length, 0);
});

test('unknown email gets the same answer and no email', async () => {
  const res = await POST(request({ email: 'nobody@example.com' }));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { sent: true });
  assert.equal(emails.length, 0);
});

test('known email gets one reset link that points at /reset-password with the hashed token', async () => {
  const res = await POST(request({ email: '  Owner@Example.com ' }));
  assert.equal(res.status, 200);
  assert.equal(emails.length, 1);
  assert.equal(emails[0].to, knownEmail);
  assert.deepEqual(linkCalls.at(-1), { type: 'recovery', email: knownEmail });
  assert.match(emails[0].text, /https:\/\/www\.openingsignal\.com\/reset-password\?token_hash=abc123hash&type=recovery/);
});

test('a second request inside the cooldown sends nothing', async () => {
  const res = await POST(request({ email: knownEmail }));
  assert.equal(res.status, 200);
  assert.equal(emails.length, 1);
});

test('helpers: url and password rules', () => {
  assert.equal(buildPasswordResetUrl('https://x.test', 'h'), 'https://x.test/reset-password?token_hash=h&type=recovery');
  assert.equal(passwordProblem('short', 'short'), 'Use at least 8 characters.');
  assert.equal(passwordProblem('longenough', 'different1'), 'The passwords do not match.');
  assert.equal(passwordProblem('longenough', 'longenough'), null);
});

import assert from 'node:assert/strict';
import { test, mock } from 'node:test';
import { NextRequest } from 'next/server.js';

const USER_ID = '6cb4f1b1-8ab6-49fa-85ff-53b88c41c845';
const TOKEN = 'a'.repeat(64);
const { hashMoveToken, grantAllows, buildMoveAccountUrl } = await import('../src/lib/account-email-move.ts');

let user;
let updates = [];
let tableWrites = [];
let clashRows = [];

function resetUser(grant) {
  user = { id: USER_ID, email: 'old@corp.com', app_metadata: { provider: 'google', ...(grant ? { email_move: grant } : {}) } };
  updates = [];
  tableWrites = [];
  clashRows = [];
}

const liveGrant = () => ({ token_hash: hashMoveToken(TOKEN), new_email: 'new@school.edu', expires_at: new Date(Date.now() + 86400000).toISOString() });

const admin = {
  auth: { admin: {
    getUserById: async (id) => (id === USER_ID ? { data: { user }, error: null } : { data: { user: null }, error: { message: 'not found' } }),
    updateUserById: async (id, attrs) => { updates.push({ id, attrs });

 return { data: { user: { ...user, email: attrs.email } }, error: null }; },
  } },
  from: (table) => {
    const q = {
      select: () => q, ilike: () => q, neq: () => q,
      limit: async () => ({ data: clashRows, error: null }),
      update: (row) => ({ eq: async (key, value) => { tableWrites.push({ table, row, key, value });

 return { error: null }; } }),
    };

    return q;
  },
};

mock.module('@/lib/supabase-server', { namedExports: {
  createServerClient: () => { throw new Error('not used'); },
  createServiceRoleClient: () => admin,
} });

const { POST } = await import('../src/app/api/account/move-email/route.ts');

const call = (body) => POST(new NextRequest('https://www.openingsignal.com/api/account/move-email', {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
}));

test('no grant, wrong token, wrong email, or expired grant: 403 and nothing changes', async () => {
  resetUser(null);
  assert.equal((await call({ userId: USER_ID, token: TOKEN, email: 'new@school.edu' })).status, 403);
  resetUser(liveGrant());
  assert.equal((await call({ userId: USER_ID, token: 'b'.repeat(64), email: 'new@school.edu' })).status, 403);
  assert.equal((await call({ userId: USER_ID, token: TOKEN, email: 'attacker@evil.com' })).status, 403);
  resetUser({ ...liveGrant(), expires_at: new Date(Date.now() - 1000).toISOString() });
  assert.equal((await call({ userId: USER_ID, token: TOKEN, email: 'new@school.edu' })).status, 403);
  assert.equal(updates.length, 0);
});

test('valid link with password moves the email, sets the password, and updates profile tables', async () => {
  resetUser(liveGrant());
  const res = await call({ userId: USER_ID, token: TOKEN, email: 'New@School.edu', password: 'longenough1' });
  assert.equal(res.status, 200);
  assert.equal(updates.length, 1);
  assert.equal(updates[0].attrs.email, 'new@school.edu');
  assert.equal(updates[0].attrs.email_confirm, true);
  assert.equal(updates[0].attrs.password, 'longenough1');
  assert.equal(updates[0].attrs.app_metadata.email_move.old_email, 'old@corp.com');
  assert.deepEqual(tableWrites.map((w) => w.table).sort(), ['newsletter_territories', 'profiles', 'signup_notification_state']);
  assert.ok(tableWrites.every((w) => w.key === 'user_id' && w.value === USER_ID && w.row.email === 'new@school.edu'));
});

test('Google path moves the email without a password', async () => {
  resetUser(liveGrant());
  assert.equal((await call({ userId: USER_ID, token: TOKEN, email: 'new@school.edu' })).status, 200);
  assert.equal('password' in updates[0].attrs, false);
});

test('another profile already on the new email: 409', async () => {
  resetUser(liveGrant());
  clashRows = [{ user_id: 'someone-else' }];
  assert.equal((await call({ userId: USER_ID, token: TOKEN, email: 'new@school.edu' })).status, 409);
  assert.equal(updates.length, 0);
});

test('short password is rejected before any lookup', async () => {
  resetUser(liveGrant());
  assert.equal((await call({ userId: USER_ID, token: TOKEN, email: 'new@school.edu', password: 'short' })).status, 400);
  assert.equal(updates.length, 0);
});

test('helpers', () => {
  assert.equal(grantAllows(liveGrant(), 'not-hex', 'new@school.edu'), false);
  assert.equal(buildMoveAccountUrl('https://x.test', 'u1', 't1', 'a@b.edu'), 'https://x.test/move-account?u=u1&token=t1&email=a%40b.edu');
});

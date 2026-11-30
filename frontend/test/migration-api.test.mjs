import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test, mock } from 'node:test';
import { NextRequest } from 'next/server.js';

let records = [];
let emails = [];
let rpcCalls = [];
let sourceVerified = true;
let rpcError = null;
const newUser = { id: 'new', email: 'new@example.com', email_confirmed_at: '2026-10-01' };

const admin = {
  auth: { admin: { getUserById: async () => ({ data: { user: { id: 'old', email: sourceVerified ? 'old@example.com' : 'different@example.com', email_confirmed_at: '2026-10-01' } }, error: null }) } },
  from: (table) => {
    const filters = {};

    const query = {
      select: () => query, eq: (key, value) => { filters[key] = value;

 return query; },
      ilike: () => query, gte: async () => ({ count: 0, error: null }),
      maybeSingle: async () => ({ data: table === 'profiles'
        ? { user_id: 'old', tier: 'pro', subscription_status: 'active' }
        : records.find(row => row.token_hash === filters.token_hash && row.destination_user_id === filters.destination_user_id) ?? null, error: null }),
      insert: async (row) => { records.push(row);

 return { error: null }; },
      delete: () => query,
    };

    return query;
  },
  rpc: async (name, args) => { rpcCalls.push({ name, args });

 return { data: { success: true }, error: rpcError }; },
};

mock.module('@/lib/supabase-server', { namedExports: {
  createServerClient: () => ({ auth: { getUser: async (token) => ({ data: { user: token === 'valid' ? newUser : null }, error: null }) } }),
  createServiceRoleClient: () => admin,
} });

mock.module('@/lib/resend', { namedExports: { getResendClient: () => ({ emails: { send: async (mail) => { emails.push(mail);

 return { error: null }; } } }) } });

const { POST: requestTransfer } = await import('../src/app/api/migrate/transfer/route.ts');
const { POST: confirmTransfer } = await import('../src/app/api/migrate/confirm/route.ts');

function request(path, body, token = 'valid') {
  return new NextRequest(`https://www.openingsignal.com/api/migrate/${path}`, {
    method: 'POST', headers: { authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
}

test('verified old email and authenticated destination are both required; token is hashed and bound', async () => {
  assert.equal((await requestTransfer(request('transfer', { email: 'old@example.com' }, 'invalid'))).status, 401);
  assert.equal(records.length, 0);
  sourceVerified = false;
  assert.equal((await requestTransfer(request('transfer', { email: 'old@example.com' }))).status, 200);
  assert.equal(records.length, 0);
  sourceVerified = true;
  assert.equal((await requestTransfer(request('transfer', { email: 'new@example.com' }))).status, 409);
  assert.equal((await requestTransfer(request('transfer', { email: 'old@example.com' }))).status, 200);
  assert.equal(records.length, 1);
  assert.equal(rpcCalls.length, 0, 'request alone never transfers billing');
  assert.equal(emails[0].to, 'old@example.com');
  assert.match(emails[0].text, /old@example.com → new@example.com/);
  assert.match(emails[0].text, /subscription and ZIPs switch/);
  const secret = emails[0].text.match(/#transfer=([a-f0-9]{64})/)[1];
  assert.equal(records[0].token_hash, createHash('sha256').update(secret).digest('hex'));
  assert.equal(records[0].destination_user_id, 'new');
  assert.equal((await confirmTransfer(request('confirm', { token: secret }, 'invalid'))).status, 401);
  assert.equal((await confirmTransfer(request('confirm', { token: '0'.repeat(64) }))).status, 403);
  assert.equal(rpcCalls.length, 0);
  sourceVerified = false;
  assert.equal((await confirmTransfer(request('confirm', { token: secret }))).status, 409);
  assert.equal(rpcCalls.length, 0);
  sourceVerified = true;
  const confirmed = await confirmTransfer(request('confirm', { token: secret }));
  assert.equal(confirmed.status, 200);
  assert.equal((await confirmed.json()).redirect, '/restaurantmap');
  assert.deepEqual(rpcCalls[0], { name: 'complete_account_migration', args: { p_token_hash: records[0].token_hash, p_destination_user_id: 'new' } });
  rpcError = { message: 'expired' };
  assert.equal((await confirmTransfer(request('confirm', { token: secret }))).status, 409);
});

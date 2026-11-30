import assert from 'node:assert/strict';
import { test, mock } from 'node:test';
import { NextRequest } from 'next/server.js';

let owner, transfer = null, available = true, providerError = null;

const admin = {
  from: table => {
    const query = {
      select: () => query,
      eq: (key, value) => { if (table === 'account_migrations' && key === 'source_user_id') owner = value;

 return query; },
      not: () => query,
      maybeSingle: async () => ({ data: table === 'account_migrations' ? transfer : available ? { user_id: 'new' } : null, error: null }),
    };

    return query;
  },
  auth: { admin: { getUserById: async () => ({ data: { user: available ? { email: 'new@example.com' } : null }, error: providerError ?? (available ? null : { status: 404 }) }) } },
};

mock.module('@/lib/supabase-server', { namedExports: {
  createServerClient: () => ({ auth: { getUser: async token => ({ data: { user: token === 'valid' ? { id: 'old', email_confirmed_at: '2026-10-16' } : null }, error: null }) } }),
  createServiceRoleClient: () => admin,
} });

const { GET } = await import('../src/app/api/migrate/status/route.ts');
const request = token => new NextRequest('https://www.openingsignal.com/api/migrate/status?source_user_id=another-person', { headers: { Authorization: `Bearer ${token}` } });

test('completed-switch status belongs only to the signed-in source and distinguishes unavailable accounts from provider errors', async () => {
  assert.equal((await GET(request('invalid'))).status, 401);
  assert.equal(owner, undefined);
  assert.deepEqual(await (await GET(request('valid'))).json(), { completed: false });
  assert.equal(owner, 'old', 'never trust source IDs from the request');
  transfer = { source_email: 'old@example.com', destination_email: 'new@example.com', destination_user_id: 'new' };
  const completed = await GET(request('valid'));
  assert.equal(completed.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await completed.json(), { completed: true, sourceEmail: 'old@example.com', destinationEmail: 'new@example.com', destinationAvailable: true });
  available = false;
  assert.equal((await (await GET(request('valid'))).json()).destinationAvailable, false);
  providerError = { status: 503 };
  assert.equal((await GET(request('valid'))).status, 503);
});

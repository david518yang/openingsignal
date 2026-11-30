import assert from 'node:assert/strict';
import { test, mock } from 'node:test';
import { NextRequest } from 'next/server.js';

const writes = [];
let failStorage = false;

mock.module('@/lib/supabase-server', { namedExports: {
  createServerClient: () => ({ auth: { getUser: async (token) => ({ data: { user: token === 'valid' ? { id: 'verified-user' } : null }, error: null }) } }),
  createServiceRoleClient: () => ({ from: () => ({ upsert: async (rows, options) => { writes.push({ rows, options });

 return { error: failStorage ? new Error('test unavailable') : null, count: rows.length }; } }) }),
} });

const { POST } = await import('../src/app/api/analytics/events/route.ts');
const row = { event_id: '11111111-1111-4111-8111-111111111111', event_name: 'Page Viewed', properties: { user_id: 'spoofed' } };

function request(body, extraHeaders = {}) {
  return new NextRequest('https://www.openingsignal.com/api/analytics/events', { method: 'POST', headers: { origin: 'https://www.openingsignal.com', 'Content-Type': 'application/json', ...extraHeaders }, body: JSON.stringify(body) });
}

test('HTTP ingest validates identity/origin and requests immutable idempotent writes', async () => {
  const unauthorized = await POST(request({ events: [row] }, { authorization: 'Bearer expired' }));
  assert.equal(unauthorized.status, 401);
  assert.equal(writes.length, 0);
  assert.equal((await POST(request({ events: [row] }, { origin: 'https://elsewhere.example' }))).status, 403);
  assert.equal((await POST(request({ events: [row] }, { 'content-length': '64001' }))).status, 413);
  const good = await POST(request({ events: [row] }, { authorization: 'Bearer valid' }));
  assert.equal(good.status, 200);
  assert.equal(writes[0].rows[0].user_id, 'verified-user');
  assert.equal(writes[0].rows[0].properties.user_id, undefined);
  assert.deepEqual(writes[0].options, { onConflict: 'id', ignoreDuplicates: true, count: 'exact' });
  assert.equal((await POST(request({ events: [null, false, { event_name: 'unknown' }] }))).status, 200);
  assert.equal(writes.length, 1);
  failStorage = true;
  const originalError = console.error;
  console.error = () => {};

  try { assert.equal((await POST(request({ events: [row] }))).status, 503); }
  finally { console.error = originalError; }
});

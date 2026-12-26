/**
 * A failing database call must not tell the browser our table, column or host names, and the server
 * log keeps the real error without e-mail, phone or key. The last test reads every API route.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { mock, test } from 'node:test';
import { NextRequest } from 'next/server.js';

mock.module('server-only', { namedExports: {} });

Object.assign(process.env, {
  NEXT_PUBLIC_SUPABASE_URL: 'https://db.example.test',
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'anon-test',
  SUPABASE_SERVICE_ROLE_KEY: 'service-test',
});

const LEAD_ID = '10000000-0000-0000-0000-000000000001';

const USER = { id: '30000000-0000-0000-0000-000000000003', aud: 'authenticated', email: 'ana@example.test' };

const DATABASE_ERROR = {
  code: '42703',
  message: 'column profiles.secret_column does not exist for ana@example.test, 555-010-1234, sk_live_abcdef123456',
};

const answer = (body, status) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

let databaseCalls = 0;

globalThis.fetch = async (input) => {
  if (String(input?.url ?? input).includes('/auth/v1/user')) return answer(USER, 200);

  databaseCalls += 1;

  return answer(DATABASE_ERROR, 400);
};

const logged = [];

console.error = (...parts) => logged.push(parts.map((part) => part?.message ?? String(part)).join(' '));

const { serverFailure, withoutPrivateText } = await import('@/lib/server-failure');

const request = (path, method, body) =>
  new NextRequest(`https://site.example.test/api/${path}`, {
    method,
    headers: { authorization: 'Bearer token', 'content-type': 'application/json' },
    body: body && JSON.stringify(body),
  });

const CALLS = [
  ['restaurants/[id]/saved', 'PATCH', { saved: true }],
  ['restaurants/[id]/saved', 'PATCH', { saved: false }],
  ['restaurants/[id]/saved', 'GET'],
  ['restaurants/[id]/pipeline', 'PATCH', { pipeline_stage: 'contacted' }],
  ['restaurants/[id]/pipeline', 'PATCH', { pipeline_stage: 'new' }],
  ['restaurants/[id]/pipeline', 'GET'],
  ['users/notification-preferences', 'GET'],
  ['users/update-zipcodes', 'POST', { zipcodes: ['62704'] }],
  ['users/init-profile', 'POST', { user_id: USER.id }],
  ['onboarding/survey', 'POST', { company_name: 'Example Co', industry: 'other', zipcodes: ['62704'] }],
  ['territory-jobs/zip-count', 'GET'],
];

for (const [route, method, body] of CALLS) {
  test(`${method} ${route} ${JSON.stringify(body ?? {})}: no database words in the answer`, async () => {
    const handlers = await import(`@/app/api/${route}/route`);
    databaseCalls = 0;
    const response = await handlers[method](request(route, method, body), { params: { id: LEAD_ID } });
    const text = await response.text();

    assert.ok(databaseCalls > 0, `no database call was made: ${response.status} ${text}`);
    assert.doesNotMatch(text, /secret_column|profiles\.|does not exist|42703|example\.test|sk_live/);
  });
}

test('the log keeps the error and its code, without mail, phone and key', async () => {
  for (const cause of [DATABASE_ERROR, Object.assign(new Error(DATABASE_ERROR.message), { code: '42703' })]) {
    logged.length = 0;
    const response = serverFailure('saved:', cause, 'We could not save this lead.');

    assert.equal(response.status, 500);
    assert.deepEqual(await response.json(), { error: 'We could not save this lead.' });
    assert.equal(logged[0], 'saved: column profiles.secret_column does not exist for [removed], [removed], [removed] 42703');
  }

  assert.equal(withoutPrivateText('ZIP 62704, 12 rows'), 'ZIP 62704, 12 rows');
  assert.doesNotThrow(() => serverFailure('odd:', undefined, 'x'));
});

test('no API route puts the text of an error into its answer', () => {
  const root = new URL('../src/app/api/', import.meta.url);
  const found = [];

  for (const file of readdirSync(root, { recursive: true })) {
    if (!file.endsWith('.ts') || /\.(test|guard)\.ts$/.test(file)) continue;

    const text = readFileSync(new URL(file.replace(/[[\]]/g, encodeURIComponent), root), 'utf8');

    for (const call of text.matchAll(/Response\.json\(\s*\{[^;]*?\}\s*[,)]/g)) {
      if (/\b\w*(?:e|err|error)\b(?: as \w+\))?\??\.message|String\((?:e|err|error)\)|\w*Error\??\.message/i.test(call[0])) {
        found.push(`${file}:${text.slice(0, call.index).split('\n').length}`);
      }
    }
  }

  assert.deepEqual(found, [], 'use serverFailure() from @/lib/server-failure');
});

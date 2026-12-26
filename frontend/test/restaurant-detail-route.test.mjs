import assert from 'node:assert/strict';
import { test, mock } from 'node:test';
import { NextRequest } from 'next/server.js';

const LIVE = '1d93094f-e18f-442d-816a-1be9b82e8f80';
const RETIRED = '880c5a77-5825-4313-872a-34e60ca3290d';
const HELD = '3e24b97c-9500-429f-8309-62d0bf8cdd27';
const MERGED = '882ddc89-95ce-4e92-b499-60eaed2a7a5f';
const MERGED_TO_HIDDEN = 'f75851d3-b6d9-483d-bec4-9b6eed28d456';
const MISSING = '0b0b0b0b-0000-4000-8000-000000000000';
const RETAIL = '7c3aed00-1111-4222-8333-444444444444';
const BROKEN = 'b20ce000-0000-4000-8000-000000000000';

// Hydration returns the raw row; the route must drop what no page reads.
const INTERNAL = { lead_status_reason: 'internal words', a_new_column: 'internal words' };

// restaurants_prod as the service role sees it (hidden rows included).
const prodRows = [
  { id: LIVE, name: 'Live Taqueria', display_eligible: true, tags: ['newsletter_featured'] },
  {
    id: RETIRED,
    name: 'Kebab Corner',
    display_eligible: false,
    display_eligible_reason: 'retired:already_operational',
    tags: ['newsletter_featured', 'retired:already_operational', 'manual_audit:retire:2026-10-06'],
    owner_email: 'owner@example.com',
    opening_estimate_json: {
      retired: { reason: 'already_operational', actor: 'matt', evidence_url: 'https://example.com/proof', note: 'open since 2017' },
    },
  },
  { id: HELD, name: 'Taco Spot', display_eligible: false, display_eligible_reason: 'lead_status_hold', tags: [] },
  {
    id: MERGED,
    name: 'Kebab Corner (dup)',
    display_eligible: false,
    display_eligible_reason: 'retired:duplicate',
    tags: ['newsletter_featured', 'retired:duplicate', `duplicate_of:${LIVE}`],
  },
  {
    id: MERGED_TO_HIDDEN,
    name: 'Second Dup',
    display_eligible: false,
    display_eligible_reason: 'retired:duplicate',
    tags: ['retired:duplicate', `duplicate_of:${HELD}`],
  },
];

function fakeServiceRole() {
  return {
    from(table) {
      let rows = table === 'restaurants_prod' ? [...prodRows] : [];
      let broken = false;

      const builder = {
        select: () => builder,
        eq: (col, value) => { broken ||= value === BROKEN;
          rows = rows.filter((r) => r[col] === value);

 return builder; },
        like: () => builder,
        order: () => builder,
        limit: (n) => Promise.resolve({ data: rows.slice(0, n), error: null }),
        maybeSingle: () => Promise.resolve(broken
          ? { data: null, error: { message: 'column restaurants_prod.tags does not exist' } }
          : { data: rows[0] ?? null, error: null }),
      };

      return builder;
    },
  };
}

mock.module('server-only', { namedExports: {} });

mock.module('@/lib/supabase-server', { namedExports: { createServiceRoleClient: fakeServiceRole } });

mock.module('@/lib/server-plan-access', { namedExports: {
  requireRestaurantMapAccess: async () => ({ ok: true, supabase: { viewer: true }, leads: fakeServiceRole(), zipScope: null }),
} });

// Viewer hydration only ever returns display-eligible prod rows.
mock.module('@/lib/restaurant-evidence-server', { namedExports: {
  // With a retail client (vertical=retail|all), a missing food id falls back
  // to retail_leads_prod, as the real hydrateRestaurantsByIds does.
  hydrateRestaurantById: async ({ id, retailSupabase }) => {
    const row = prodRows.find((r) => r.id === String(id) && r.display_eligible === true);

    if (row) return { id: row.id, restaurant_name: row.name, ...INTERNAL };

    if (retailSupabase && String(id) === RETAIL) return { id: RETAIL, restaurant_name: 'Corner Boutique', lead_kind: 'retail', ...INTERNAL };

    return null;
  },
} });

const { GET } = await import('../src/app/api/restaurants/[id]/route.ts');

async function get(id, query = '') {
  const res = await GET(new NextRequest(`https://www.openingsignal.com/api/restaurants/${id}${query}`), { params: { id } });

  return { status: res.status, body: await res.json() };
}

test('a visible lead hydrates as before', async () => {
  assert.deepEqual(await get(LIVE), { status: 200, body: { id: LIVE, restaurant_name: 'Live Taqueria' } });
});

test('a retired lead answers 410 with only the name and a plain reason', async () => {
  const { status, body } = await get(RETIRED);
  assert.equal(status, 410);
  assert.deepEqual(body, { status: 'retired', name: 'Kebab Corner', reason_label: 'It has been open for a while.' });
});

test('a hidden (held) lead answers 410 without a reason', async () => {
  assert.deepEqual(await get(HELD), { status: 410, body: { status: 'hidden', name: 'Taco Spot', reason_label: null } });
});

test('an unknown id stays 404 and reveals nothing', async () => {
  assert.deepEqual(await get(MISSING), { status: 404, body: { error: 'Not found' } });
  assert.deepEqual(await get('not-a-uuid'), { status: 404, body: { error: 'Not found' } });
});

test('a retired duplicate still redirects to its live survivor', async () => {
  assert.deepEqual(await get(MERGED), { status: 200, body: { id: LIVE, restaurant_name: 'Live Taqueria' } });
});

test('a duplicate whose survivor is hidden says it was merged', async () => {
  assert.deepEqual(await get(MERGED_TO_HIDDEN), {
    status: 410,
    body: { status: 'retired', name: 'Second Dup', reason_label: 'It was merged into another lead.' },
  });
});

test('retail lookups skip the restaurant prod notice', async () => {
  assert.equal((await get(RETIRED, '?vertical=retail')).status, 404);
});

test('a deep link (vertical=all) opens a retail lead', async () => {
  assert.deepEqual(await get(RETAIL, '?vertical=all'), {
    status: 200,
    body: { id: RETAIL, restaurant_name: 'Corner Boutique', lead_kind: 'retail' },
  });
  assert.equal((await get(RETAIL)).status, 404);
});

test('a deep link (vertical=all) keeps the food merge and 410 notices', async () => {
  assert.deepEqual(await get(LIVE, '?vertical=all'), { status: 200, body: { id: LIVE, restaurant_name: 'Live Taqueria' } });
  assert.deepEqual(await get(MERGED, '?vertical=all'), { status: 200, body: { id: LIVE, restaurant_name: 'Live Taqueria' } });
  assert.equal((await get(RETIRED, '?vertical=all')).status, 410);
});

test('a failed database read answers 500 in plain words; its own text goes to the server log only', async () => {
  const log = mock.method(console, 'error', () => {});
  const answer = await get(BROKEN);
  const logged = log.mock.calls.map((call) => call.arguments.map(String).join(' ')).join('\n');
  log.mock.restore();

  assert.deepEqual(answer, { status: 500, body: { error: 'Could not load this lead. Please try again.' } });
  assert.match(logged, /column restaurants_prod\.tags does not exist/);
});

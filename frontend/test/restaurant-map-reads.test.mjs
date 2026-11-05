import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import { NextRequest, NextResponse } from 'next/server.js';

const food = [
  { id: '10000000-0000-0000-0000-000000000001', display_eligible: true, zip_code: '90001', created_at: '2026-11-05T00:00:00Z', restaurant_name: 'Cafe', address: '1 Main St', city: 'Los Angeles', state: 'CA', latitude: 34, longitude: -118 },
  { id: '10000000-0000-0000-0000-000000000002', display_eligible: true, zip_code: '90001', created_at: '2026-11-04T00:00:00Z', restaurant_name: 'Address pending' },
  { id: '10000000-0000-0000-0000-000000000003', display_eligible: false, zip_code: '90001', created_at: '2026-11-05T00:00:00Z' },
];
const retail = [{ ...food[0], id: '20000000-0000-0000-0000-000000000001', restaurant_name: 'Store' }];
let allowed = true;
let serviceCalls = 0;
let foodTokens = [];
let selections = [];
function client() {
  return { from(table) {
    let rows = table === 'restaurants_prod' ? [...food] : table === 'retail_leads_prod' ? [...retail] : [];
    let limit = Infinity;
    const query = {
      select(columns) { selections.push({ table, columns }); return query; },
      eq(key, value) { rows = rows.filter(row => row[key] === value); return query; },
      in(key, values) { rows = rows.filter(row => values.includes(row[key])); return query; },
      gt(key, value) { rows = rows.filter(row => row[key] > value); return query; },
      gte(key, value) { rows = rows.filter(row => row[key] >= value); return query; },
      lt(key, value) { rows = rows.filter(row => row[key] < value); return query; },
      or(expression) {
        const zips = expression.split(',').map(term => term.match(/zip_code\.like\.\*(\d{5})\*/)?.[1]);
        assert.ok(zips.every(Boolean));
        rows = rows.filter(row => zips.some(zip => row.zip_code?.includes(zip)));
        return query;
      },
      order() { rows.sort((a, b) => a.id.localeCompare(b.id)); return query; },
      limit(value) { limit = value; return query; },
      then(resolve) { return Promise.resolve({ data: rows.slice(0, limit), error: null }).then(resolve); },
    };
    return query;
  } };
}
mock.module('@/lib/supabase-server', { namedExports: {
  createServerClient(token) { foodTokens.push(token); return client(); },
  createServiceRoleClient() { serviceCalls++; return client(); },
} });
mock.module('@/lib/server-plan-access', { namedExports: {
  requireRestaurantMapAccess: async () => allowed
    ? { ok: true, token: 'verified-user-session', user: { id: 'user' } }
    : { ok: false, response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) },
} });
const { GET: pins } = await import('../src/app/api/restaurants/pins/route.ts');
const { GET: cards } = await import('../src/app/api/restaurants/route.ts');
const { resetPinRowCache, getEligiblePinRows } = await import('../src/lib/restaurant-pins.ts');
function reset() { resetPinRowCache(); allowed = true; serviceCalls = 0; foodTokens = []; selections = []; }

test('food pins and cards use verified user access; recent IDs include unmappable leads', async () => {
  reset();
  const response = await pins(new NextRequest('https://example.test/api/restaurants/pins?zip_code=90001'));
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.pins.length, 1);
  assert.equal(data.total, 2);
  assert.deepEqual(data.recently_added.restaurant_ids, food.slice(0, 2).map(row => row.id));
  const cardResponse = await cards(new NextRequest('https://example.test/api/restaurants?zip_code=90001'));
  assert.equal(cardResponse.status, 200);
  assert.equal((await cardResponse.json()).restaurants.length, 2);
  assert.equal(serviceCalls, 0);
  assert.ok(foodTokens.length > 0);
  assert.ok(foodTokens.every(token => token === 'verified-user-session'));
  assert.ok(selections.filter(s => s.table === 'restaurants_prod').every(s => s.columns.includes('opening_estimate_json:pin_estimate')));
});

test('retail still requires its separate privileged read', async () => {
  reset();
  const response = await pins(new NextRequest('https://example.test/api/restaurants/pins?vertical=all&zip_code=90001'));
  assert.equal(response.status, 200);
  assert.equal((await response.json()).pins.length, 2);
  assert.equal(serviceCalls, 1);
});

test('denied sessions cannot use a warm pin cache, and missing sessions fail closed', async () => {
  reset();
  await pins(new NextRequest('https://example.test/api/restaurants/pins'));
  allowed = false;
  assert.equal((await pins(new NextRequest('https://example.test/api/restaurants/pins'))).status, 401);
  assert.equal((await cards(new NextRequest('https://example.test/api/restaurants'))).status, 401);
  await assert.rejects(getEligiblePinRows(''), /verified map session/);
});

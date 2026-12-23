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

// Profile tier the access check returns. Retail lists are admin-only.
let tier = 'admin';

// False until the zip5s migration runs; then `overlaps` errors like PostgREST.
let zipIndexReady = true;

// False until the pin_zoning / list_analysis migration runs; then compact select errors 42703.
let compactColumnsReady = true;
let zipFilters = [];

function client() {
  return { from(table) {
    let rows = table === 'restaurants_prod' ? [...food] : table === 'retail_leads_prod' ? [...retail] : [];
    let limit = Infinity;
    let error = null;

    const query = {
      select(columns) {
        selections.push({ table, columns });

        if (!compactColumnsReady && (columns.includes(':pin_zoning') || columns.includes(':list_analysis'))) {
          error = { code: '42703', message: `column ${table}.list_analysis does not exist` };
        }

        return query;
      },
      eq(key, value) { rows = rows.filter(row => row[key] === value);

 return query; },
      in(key, values) { rows = rows.filter(row => values.includes(row[key]));

 return query; },
      gt(key, value) { rows = rows.filter(row => row[key] > value);

 return query; },
      gte(key, value) { rows = rows.filter(row => row[key] >= value);

 return query; },
      lt(key, value) { rows = rows.filter(row => row[key] < value);

 return query; },
      or(expression) {
        const zips = expression.split(',').map(term => term.match(/zip_code\.like\.\*(\d{5})\*/)?.[1]);
        assert.ok(zips.every(Boolean));
        zipFilters.push('like');
        rows = rows.filter(row => zips.some(zip => row.zip_code?.includes(zip)));

        return query;
      },
      overlaps(key, values) {
        assert.equal(key, 'zip5s');
        zipFilters.push('index');

        if (!zipIndexReady) error = { code: '42703', message: `column ${table}.zip5s does not exist` };
        rows = rows.filter(row => values.some(zip => (row.zip_code ?? '').match(/(?<![0-9])[0-9]{5}/g)?.includes(zip)));

        return query;
      },
      order() { rows.sort((a, b) => a.id.localeCompare(b.id));

 return query; },
      limit(value) { limit = value;

 return query; },
      then(resolve) { return Promise.resolve(error ? { data: null, error } : { data: rows.slice(0, limit), error: null }).then(resolve); },
    };

    return query;
  } };
}

mock.module('server-only', { namedExports: {} });

mock.module('@/lib/supabase-server', { namedExports: {
  createServerClient(token) { foodTokens.push(token);

 return client(); },
  createServiceRoleClient() { serviceCalls++;

 return client(); },
} });

mock.module('@/lib/server-plan-access', { namedExports: {
  requireRestaurantMapAccess: async () => allowed
    ? { ok: true, token: 'verified-user-session', user: { id: 'user' }, tier, supabase: client(), leads: client(), zipScope: null }
    : { ok: false, response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) },
} });

const { GET: pins } = await import('../src/app/api/restaurants/pins/route.ts');
const { GET: cards } = await import('../src/app/api/restaurants/route.ts');
const { GET: recentlyAdded } = await import('../src/app/api/restaurants/recently-added/route.ts');
const { GET: csvExport } = await import('../src/app/api/exports/csv/route.ts');
const { resetPinRowCache, getEligiblePinRows } = await import('../src/lib/restaurant-pins.ts');

function reset() { resetPinRowCache(); allowed = true; tier = 'admin'; serviceCalls = 0; foodTokens = []; selections = []; zipIndexReady = true; compactColumnsReady = true; zipFilters = []; }

test('shared pins never read with one user token; recent IDs include unmappable leads', async () => {
  reset();
  const response = await pins(new NextRequest('https://example.test/api/restaurants/pins?zip_code=90001'));
  assert.equal(response.status, 200);
  // The shared pin cache reads with the service role, after the plan gate. With
  // one user's token, a plan that just ended would cache an empty map for all.
  assert.ok(serviceCalls > 0);
  assert.deepEqual(foodTokens, []);
  const data = await response.json();
  assert.equal(data.pins.length, 1);
  assert.equal(data.total, 2);
  assert.deepEqual(data.recently_added.restaurant_ids, food.slice(0, 2).map(row => row.id));
  const cardResponse = await cards(new NextRequest('https://example.test/api/restaurants?zip_code=90001'));
  assert.equal(cardResponse.status, 200);
  assert.equal((await cardResponse.json()).restaurants.length, 2);
  // The cards too: the database refuses a user's token on lead tables.
  assert.deepEqual(foodTokens, []);
  assert.ok(selections.filter(s => s.table === 'restaurants_prod').every(s => s.columns.includes('opening_estimate_json:pin_estimate')));
});

test('territory reads use the zip5s index, and fall back to LIKE before the migration', async () => {
  reset();
  let response = await pins(new NextRequest('https://example.test/api/restaurants/pins?zip_code=90001'));
  assert.equal((await response.json()).pins.length, 1);
  assert.deepEqual([...new Set(zipFilters)], ['index']);

  reset();
  zipIndexReady = false;
  response = await pins(new NextRequest('https://example.test/api/restaurants/pins?zip_code=90001'));
  assert.equal(response.status, 200);
  assert.equal((await response.json()).pins.length, 1);
  assert.deepEqual(zipFilters.slice(0, 2), ['index', 'like']);
  // The missing field is remembered: later pages go straight to LIKE.
  assert.ok(zipFilters.slice(1).every(kind => kind === 'like'));
});

test('an admin asking for all gets both tables', async () => {
  reset();
  const response = await pins(new NextRequest('https://example.test/api/restaurants/pins?vertical=all&zip_code=90001'));
  assert.equal(response.status, 200);
  assert.equal((await response.json()).pins.length, 2);
  assert.deepEqual([...new Set(selections.map(s => s.table))], ['restaurants_prod', 'retail_leads_prod']);
});

test('denied sessions cannot use a warm pin cache, and missing sessions fail closed', async () => {
  reset();
  await pins(new NextRequest('https://example.test/api/restaurants/pins'));
  allowed = false;
  assert.equal((await pins(new NextRequest('https://example.test/api/restaurants/pins'))).status, 401);
  assert.equal((await cards(new NextRequest('https://example.test/api/restaurants'))).status, 401);
  await assert.rejects(getEligiblePinRows(''), /verified map session/);
});

test('default retail pins use the card classifier without collapsing to a loaded card page', async () => {
  const { readFile } = await import('node:fs/promises');
  const actual = JSON.parse(await readFile(new URL('../src/lib/__tests__/fixtures/retail-visibility1195.json', import.meta.url), 'utf8'));

  const labels = [
    { id: 'childcare', restaurant_name: 'Example Childcare', label: 'Childcare center' },
    { id: 'clinic', restaurant_name: 'Example Clinic', label: 'Medical clinic' },
    { id: 'bank', restaurant_name: 'Example Finance', label: 'Financial services' },
  ].map(({ label, ...row }) => ({ ...food[0], ...row, lead_kind: 'retail', lead_analysis_json: { establishment_type_label: label } }));

  const inserted = [...actual, ...labels].map(row => ({
    ...row,
    lead_analysis_json__establishment_type_label: row.lead_analysis_json?.establishment_type_label,
    lead_analysis_json__establishment_type: row.lead_analysis_json?.establishment_type,
    lead_analysis_json__retail_category: row.lead_analysis_json?.retail_category,
  }));

  retail.push(...inserted);

  try {
    reset();
    const response = await pins(new NextRequest('https://example.test/api/restaurants/pins?vertical=retail'));
    assert.equal(response.status, 200);
    const body = await response.json();
    // Childcare is hidden like financial services (PR #362); clinics stay.
    assert.deepEqual(body.pins.map(row => row.id).sort(), [retail[0].id, actual[1].id, 'clinic'].sort());
    assert.equal(body.total, 3);
    assert.equal(body.pins.find(row => row.id === 'clinic').lead_analysis_json.establishment_type_label, 'Medical clinic');
    // Compact columns (pin_zoning + list_analysis) avoid repeated TOAST detoasts when deployed.
    assert.ok(selections.filter(s => s.table === 'retail_leads_prod').every(s => s.columns.includes('lead_analysis_json:list_analysis')));
    assert.ok(selections.filter(s => s.table === 'retail_leads_prod').every(s => s.columns.includes('address_details:pin_zoning')));
    const foodSelects = selections.filter(s => s.table === 'restaurants_prod');
    assert.ok(foodSelects.every(s => s.columns.includes('lead_analysis_json:list_analysis')));
    assert.ok(foodSelects.every(s => !/(^|, )lead_analysis_json(,|$)/.test(s.columns)));

    // Before the compact-column migration runs, pins fall back to path projections.
    reset();
    compactColumnsReady = false;
    const fallbackResponse = await pins(new NextRequest('https://example.test/api/restaurants/pins?vertical=retail'));
    assert.equal(fallbackResponse.status, 200);
    const fallbackBody = await fallbackResponse.json();
    assert.deepEqual(fallbackBody.pins.map(row => row.id).sort(), [retail[0].id, actual[1].id, 'clinic'].sort());
    assert.equal(fallbackBody.pins.find(row => row.id === 'clinic').lead_analysis_json.establishment_type_label, 'Medical clinic');
    const retailFallback = selections.filter(s => s.table === 'retail_leads_prod' && !s.columns.includes(':list_analysis'));
    assert.ok(retailFallback.length > 0);
    assert.ok(retailFallback.every(s => s.columns.includes('lead_analysis_json__establishment_type_label')));
    assert.ok(retailFallback.every(s => s.columns.includes('lead_analysis_json__retail_subcategory')));
    const foodFallback = selections.filter(s => s.table === 'restaurants_prod' && !s.columns.includes(':list_analysis'));
    assert.ok(foodFallback.length > 0);
    assert.ok(foodFallback.every(s => s.columns.includes('lead_analysis_json__establishment_type_label')));
    assert.ok(foodFallback.every(s => !s.columns.includes('lead_analysis_json__retail_category')));
    assert.ok(foodFallback.every(s => !/(^|, )lead_analysis_json(,|$)/.test(s.columns)));
  } finally {
    retail.splice(1);
    reset();
  }
});

const retailId = retail[0].id;
const ask = (path) => new NextRequest(`https://example.test${path}`);

async function retailReads(query) {
  const pinBody = await (await pins(ask(`/api/restaurants/pins?${query}`))).json();
  const cardBody = await (await cards(ask(`/api/restaurants?${query}`))).json();
  const recentBody = await (await recentlyAdded(ask(`/api/restaurants/recently-added?${query}`))).json();

  return {
    pins: pinBody.pins.some(row => row.id === retailId),
    cards: cardBody.restaurants.some(row => row.id === retailId),
    recent: recentBody.restaurant_ids.includes(retailId),
  };
}

test('admin gets retail from the list, the pins and recently added', async () => {
  reset();
  const all = { pins: true, cards: true, recent: true };
  assert.deepEqual(await retailReads('vertical=all&zip_code=90001'), all);
  assert.deepEqual(await retailReads('vertical=retail&zip_code=90001'), all);
  assert.ok(serviceCalls > 0);
});

test('a paid non-admin gets no retail row for vertical=retail or vertical=all', async () => {
  for (const vertical of ['retail', 'all', 'RETAIL', ' All ']) {
    reset();
    tier = 'pro';
    const none = { pins: false, cards: false, recent: false };
    assert.deepEqual(await retailReads(`vertical=${encodeURIComponent(vertical)}&zip_code=90001`), none, vertical);
    // The retail table is never read for a non-admin.
    assert.ok(selections.every(s => s.table !== 'retail_leads_prod'), vertical);
  }

  reset();
  tier = 'pro';
  const posted = await pins(new NextRequest('https://example.test/api/restaurants/pins', { method: 'POST', body: JSON.stringify({ vertical: 'all', zip_code: ['90001'] }) }));
  assert.ok((await posted.json()).pins.every(row => row.id !== retailId));
});

test('a non-admin asking for retail gets the food feed, byte for byte', async () => {
  const bodies = async (query) => {
    reset();
    tier = 'pro';

    return Promise.all([
      pins(ask(`/api/restaurants/pins?${query}`)).then(r => r.text()),
      cards(ask(`/api/restaurants?${query}`)).then(r => r.text()),
      recentlyAdded(ask(`/api/restaurants/recently-added?${query}`)).then(r => r.text()),
    ]);
  };

  const foodFeed = await bodies('zip_code=90001');
  assert.deepEqual(await bodies('vertical=retail&zip_code=90001'), foodFeed);
  assert.deepEqual(await bodies('vertical=all&zip_code=90001'), foodFeed);
  assert.deepEqual(await bodies('vertical=food&zip_code=90001'), foodFeed);

  // An admin's default (food) feed is the same bytes as a non-admin's.
  reset();
  assert.deepEqual(await Promise.all([
    pins(ask('/api/restaurants/pins?zip_code=90001')).then(r => r.text()),
    cards(ask('/api/restaurants?zip_code=90001')).then(r => r.text()),
    recentlyAdded(ask('/api/restaurants/recently-added?zip_code=90001')).then(r => r.text()),
  ]), foodFeed);
});

test('the CSV export refuses retail and all to a non-admin', async () => {
  const exportQuery = (vertical) => `/api/exports/csv?vertical=${vertical}&lead_id=${retailId}`;

  for (const vertical of ['retail', 'all']) {
    reset();
    tier = 'pro';
    const denied = await csvExport(ask(exportQuery(vertical)));
    assert.equal(denied.status, 403, vertical);
    assert.deepEqual(await denied.json(), { error: 'vertical_not_allowed' });

    // An admin passes the gate (501 here: no export backend in tests).
    reset();
    assert.equal((await csvExport(ask(exportQuery(vertical)))).status, 501, vertical);
  }
});

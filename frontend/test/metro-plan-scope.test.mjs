/**
 * A metro plan (Local, Regional) reads leads only in its metros. Every route
 * that returns lead data is called with a lead inside and a lead outside the
 * plan. No route reads a lead table with the user's token: the database refuses
 * it (supabase/migrations/20261223210000_server_only_lead_reads.sql).
 */
import assert from 'node:assert/strict';
import { beforeEach, mock, test } from 'node:test';
import { NextRequest } from 'next/server.js';
import { metroZips } from '../src/lib/metros.ts';

const LA = metroZips('ca-los-angeles-county');
const BOSTON = metroZips('ma-boston');
const CHICAGO = metroZips('il-cook-county');

const INSIDE = { id: '10000000-0000-0000-0000-000000000001', restaurant_name: 'Inside Cafe', zip_code: LA[0] };
const OUTSIDE = { id: '10000000-0000-0000-0000-000000000002', restaurant_name: 'Outside Diner', zip_code: BOSTON[0] };
const NO_ZIP = { id: '10000000-0000-0000-0000-000000000003', restaurant_name: 'Nowhere Grill', zip_code: null };
const SHOP = { id: '20000000-0000-0000-0000-000000000001', restaurant_name: 'Corner Shop', zip_code: LA[0] };

const row = (lead) => ({
  display_eligible: true, created_at: '2026-11-05T00:00:00Z', address: '1 Main St', city: 'Somewhere', state: 'CA',
  latitude: 34, longitude: -118, people: [{ name: 'Maya Chen' }], ...lead,
});

const TABLES = {
  restaurants_prod: [INSIDE, OUTSIDE, NO_ZIP].map(row),
  retail_leads_prod: [row(SHOP)],
};

const LEAD_TABLE = /^(restaurants|restaurant_evidence|retail_|lead_)/;

let profile;
let profileError;
let enterpriseOwner;
let userLeadReads;
let upstream;
let serial = 0;

function client(service) {
  return {
    auth: { getUser: async () => ({ data: { user: { id: `user-${serial}`, email: 'a@example.test' } }, error: null }) },
    rpc: async (name) => ({ data: name === 'can_read_leads' ? true : 0, error: null }),
    from(table) {
      if (!service && LEAD_TABLE.test(table)) userLeadReads.push(table);
      const filters = [];

      const run = () => {
        if (table === 'teams') return { data: enterpriseOwner ? [{ owner_id: 'owner' }] : [], error: null };

        if (table === 'profiles') {
          const owner = filters.some(([column, values]) => column === 'user_id' && values.includes('owner'));

          if (!owner && profileError) return { data: null, error: profileError };

          return { data: [owner ? enterpriseOwner : profile], error: null };
        }

        if (table === 'user_contact_enrichments') return { data: [{ person_name: 'Maya Chen' }], error: null };

        const data = (TABLES[table] ?? []).filter((lead) => filters.every(([column, values]) =>
          column === 'zip5s' ? values.includes(lead.zip_code) : values.includes(lead[column])));

        return { data, error: null, count: data.length };
      };

      let after = null;

      const query = new Proxy(() => undefined, {
        get(_target, prop) {
          const settle = () => {
            const result = run();

            return after && result.data ? { ...result, data: result.data.filter((lead) => lead.id > after) } : result;
          };

          if (prop === 'then') return (ok, fail) => Promise.resolve(settle()).then(ok, fail);

          if (prop === 'maybeSingle' || prop === 'single')
            return async () => ({ data: settle().data?.[0] ?? null, error: settle().error });

          return (column, value) => {
            if (prop === 'eq') filters.push([column, [value]]);

            if (prop === 'in' || prop === 'overlaps') filters.push([column, value]);

            if (prop === 'gt') after = value;

            return query;
          };
        },
      });

      return query;
    },
  };
}

mock.module('server-only', { namedExports: {} });

mock.module('@/lib/supabase-server', { namedExports: {
  createServerClient: () => client(false),
  createServiceRoleClient: () => client(true),
} });

global.fetch = async (url, init) => {
  upstream.push(`${url} ${init?.body ?? ''}`);

  return new Response('{"job_id":"job-1","upstream":true}', { status: 200, headers: { 'content-type': 'application/json' } });
};

process.env.CRM_BACKEND_URL = 'https://backend.example.test';

process.env.MODAL_API_ENDPOINT = 'https://modal.example.test';

const { resetPinRowCache } = await import('../src/lib/restaurant-pins.ts');

beforeEach(() => {
  resetPinRowCache();
  profileError = null;
  enterpriseOwner = null;
});

const active = (tier, zips, extra = {}) => ({ tier, subscription_status: 'active', zipcodes: zips, total_zips: zips, ...extra });

async function call(account, route, method, { search = '', body, id } = {}) {
  const handler = (await import(`../src/app/api/${route}/route.ts`))[method];
  serial += 1;
  profile = account;
  userLeadReads = [];
  upstream = [];
  const headers = { authorization: `Bearer token-${serial}`, 'content-type': 'application/json' };
  const url = `https://example.test/api/${route}${search}`;
  const response = await handler(new NextRequest(url, { method, headers, body: body && JSON.stringify(body) }), { params: { id } });
  const text = await response.text();
  assert.deepEqual(userLeadReads, [], `${route} read a lead table with the user's token`);

  return { status: response.status, text, upstream };
}

const local = active('local', LA.slice(0, 3));

const names = (text) => [INSIDE, OUTSIDE, NO_ZIP].flatMap((lead) => (text.includes(lead.restaurant_name) ? [lead.restaurant_name] : []));

const ZIP_ROUTES = [
  ['restaurants', 'GET', (zips) => ({ search: `?${zips.map((zip) => `zip_code=${zip}`).join('&')}` })],
  ['restaurants', 'POST', (zips) => ({ body: { zip_code: zips } })],
  ['restaurants/pins', 'GET', (zips) => ({ search: `?${zips.map((zip) => `zip_code=${zip}`).join('&')}` })],
  ['restaurants/pins', 'POST', (zips) => ({ body: { zip_code: zips } })],
];

for (const [route, method, options] of ZIP_ROUTES) {
  test(`${method} /api/${route}: a Local plan gets only its metro`, async () => {
    for (const zips of [[], [INSIDE.zip_code, OUTSIDE.zip_code], ['0'], ['9', '0', '1', '2']]) {
      const { status, text } = await call(local, route, method, options(zips));
      assert.equal(status, 200);
      assert.ok(!text.includes(OUTSIDE.restaurant_name) && !text.includes(NO_ZIP.restaurant_name), zips.join());
      assert.ok(!text.includes(OUTSIDE.zip_code), 'the ZIP options show another metro');
    }

    assert.deepEqual(names((await call(local, route, method, options([]))).text), [INSIDE.restaurant_name]);
    assert.deepEqual(names((await call(local, route, method, options([INSIDE.zip_code]))).text), [INSIDE.restaurant_name]);
    assert.deepEqual(names((await call(local, route, method, options([OUTSIDE.zip_code]))).text), []);
  });

  test(`${method} /api/${route}: the other plans keep every ZIP`, async () => {
    for (const account of [active('pro', LA.slice(0, 1)), active('max', []), active('national', []), { tier: 'admin' }]) {
      assert.deepEqual(names((await call(account, route, method, options([]))).text), [INSIDE, OUTSIDE, NO_ZIP].map((lead) => lead.restaurant_name));
      assert.deepEqual(names((await call(account, route, method, options([OUTSIDE.zip_code]))).text), [OUTSIDE.restaurant_name]);
    }
  });
}

test('pins: a cached answer of one metro is never served to another', async () => {
  const boston = active('local', BOSTON.slice(0, 2));
  assert.deepEqual(names((await call({ tier: 'admin' }, 'restaurants/pins', 'POST', { body: {} })).text).length, 3);
  assert.deepEqual(names((await call(local, 'restaurants/pins', 'POST', { body: {} })).text), [INSIDE.restaurant_name]);
  assert.deepEqual(names((await call(boston, 'restaurants/pins', 'POST', { body: {} })).text), [OUTSIDE.restaurant_name]);
});

test('recently-added counts only the metros of the plan', async () => {
  const mine = await call(local, 'restaurants/recently-added', 'GET', { search: `?zip_code=${OUTSIDE.zip_code}` });
  const theirs = await call(active('pro', []), 'restaurants/recently-added', 'GET', { search: `?zip_code=${OUTSIDE.zip_code}` });
  assert.notEqual(mine.text, theirs.text);
  assert.ok(!mine.text.includes(OUTSIDE.id));
});

test('hydrate cuts leads outside the plan', async () => {
  const ids = [INSIDE.id, OUTSIDE.id, NO_ZIP.id];
  assert.deepEqual(names((await call(local, 'restaurants/hydrate', 'POST', { body: { ids } })).text), [INSIDE.restaurant_name]);
  assert.equal(names((await call(active('pro', []), 'restaurants/hydrate', 'POST', { body: { ids } })).text).length, 3);
});

test('hydrate returns shop cards to admins only, as the list does', async () => {
  for (const vertical of ['retail', 'all']) {
    const options = { body: { ids: [SHOP.id], vertical } };
    assert.ok(!(await call(active('pro', []), 'restaurants/hydrate', 'POST', options)).text.includes(SHOP.restaurant_name), vertical);
    assert.ok((await call({ tier: 'admin' }, 'restaurants/hydrate', 'POST', options)).text.includes(SHOP.restaurant_name), vertical);
  }
});

test('detail refuses a lead outside the plan', async () => {
  const get = (account, lead, search = '') => call(account, 'restaurants/[id]', 'GET', { id: lead.id, search });
  assert.deepEqual(names((await get(local, INSIDE)).text), [INSIDE.restaurant_name]);

  for (const lead of [OUTSIDE, NO_ZIP]) {
    const refused = await get(local, lead, '?vertical=all');
    assert.equal(refused.status, 403);
    assert.equal(JSON.parse(refused.text).code, 'LEAD_OUTSIDE_PLAN');
    assert.deepEqual(names(refused.text), []);
  }

  assert.equal((await get(active('max', []), OUTSIDE)).status, 200);
  // A shop lead by id stays open to every plan that covers its ZIP.
  assert.equal((await get(local, SHOP, '?vertical=all')).status, 200);
  assert.equal((await get(active('local', BOSTON.slice(0, 1)), SHOP, '?vertical=all')).status, 403);
});

test('CSV export sends only the leads of the plan to the backend', async () => {
  const search = `?vertical=food&lead_id=${INSIDE.id}&lead_id=${OUTSIDE.id}`;
  const mixed = await call(local, 'exports/csv', 'GET', { search });
  assert.equal(mixed.upstream.length, 1);
  assert.ok(mixed.upstream[0].includes(INSIDE.id) && !mixed.upstream[0].includes(OUTSIDE.id));

  const outside = await call(local, 'exports/csv', 'GET', { search: `?vertical=food&lead_id=${OUTSIDE.id}` });
  assert.equal(outside.status, 403);
  assert.deepEqual(outside.upstream, []);

  const pro = await call(active('pro', []), 'exports/csv', 'GET', { search });
  assert.ok(pro.upstream[0].includes(OUTSIDE.id));
});

for (const crm of ['crm', 'salesforce', 'hubspot']) {
  test(`${crm} export refuses a lead outside the plan before the backend sees it`, async () => {
    const send = (account, body) => call(account, `integrations/${crm}/export`, 'POST', { body });

    for (const body of [{ leadId: OUTSIDE.id }, { restaurant_id: OUTSIDE.id }, { leadId: INSIDE.id, restaurant_id: OUTSIDE.id }, {}]) {
      const refused = await send(local, body);
      assert.equal(refused.status, Object.keys(body).length ? 403 : 400, JSON.stringify(body));
      assert.match(refused.text, Object.keys(body).length ? /LEAD_OUTSIDE_PLAN/ : /invalid_request/);
      assert.deepEqual(refused.upstream, [], JSON.stringify(body));
    }

    for (const [account, lead] of [[local, INSIDE], [active('pro', []), OUTSIDE]]) {
      const allowed = await send(account, { leadId: lead.id });
      assert.ok(!allowed.text.includes('LEAD_OUTSIDE_PLAN'));

      // The HubSpot route has no backend twin; it goes on to its own pilot check.
      if (crm !== 'hubspot') assert.equal(allowed.upstream.length, 1);
    }
  });
}

test('contact lookup and stored contacts refuse a lead outside the plan', async () => {
  const lookup = (account, lead) => call(account, 'pdl/enrich', 'POST', { body: { restaurantId: lead.id, personName: 'Maya Chen' } });
  const stored = (account, lead) => call(account, 'pdl/enrich/stored', 'GET', { search: `?restaurantId=${lead.id}` });

  for (const ask of [lookup, stored]) {
    const refused = await ask(local, OUTSIDE);
    assert.equal(refused.status, 403);
    assert.equal(JSON.parse(refused.text).code, 'LEAD_OUTSIDE_PLAN');
    assert.deepEqual(refused.upstream, []);
    assert.ok(!(await ask(local, INSIDE)).text.includes('LEAD_OUTSIDE_PLAN'));
    assert.ok(!(await ask(active('pro', []), OUTSIDE)).text.includes('LEAD_OUTSIDE_PLAN'));
  }
});

test('territory jobs and ZIP counts stay in the plan', async () => {
  const count = (account, zip) => call(account, 'territory-jobs/zip-count', 'GET', { search: `?zip=${zip}` });
  assert.equal((await count(local, INSIDE.zip_code)).status, 200);
  assert.equal((await count(active('pro', []), OUTSIDE.zip_code)).status, 200);
  assert.equal((await count(local, OUTSIDE.zip_code)).status, 403, 'also when the count is cached');

  for (const job of ['discover', 'start']) {
    const send = (account, zipcodes) => call(account, `territory-jobs/${job}`, 'POST', { body: { zipcodes } });
    const mixed = await send(local, [INSIDE.zip_code, OUTSIDE.zip_code]);
    assert.ok(mixed.upstream[0].includes(INSIDE.zip_code) && !mixed.upstream[0].includes(OUTSIDE.zip_code), job);
    const outside = await send(local, [OUTSIDE.zip_code]);
    assert.equal(outside.status, 403, job);
    assert.deepEqual(outside.upstream, [], job);
    assert.ok((await send(active('pro', []), [OUTSIDE.zip_code])).upstream[0].includes(OUTSIDE.zip_code), job);
  }
});

test('which metros count for the plan', async () => {
  const seen = async (account) => names((await call(account, 'restaurants', 'POST', { body: {} })).text);
  const both = [INSIDE.restaurant_name, OUTSIDE.restaurant_name];
  const all = [...both, NO_ZIP.restaurant_name];

  assert.deepEqual(await seen(active('regional', [LA[0], BOSTON[0]])), both);
  assert.deepEqual(await seen(active('regional', [LA[0], CHICAGO[0]])), [INSIDE.restaurant_name]);
  assert.deepEqual(await seen(active('local', [])), [], 'no metro chosen yet');
  assert.deepEqual(await seen(active('local', ['99999'])), [], 'only ZIPs outside every metro');
  // From an older plan: one metro of the saved ZIPs, the one with the most ZIPs.
  assert.deepEqual(await seen(active('local', [LA[0], ...BOSTON.slice(0, 3)])), [OUTSIDE.restaurant_name]);
  // Support lifted the cap.
  assert.deepEqual(await seen(active('local', [LA[0]], { unlimited_zipcodes: true })), all);
  assert.deepEqual(await seen(active('Local ', [LA[0]])), [INSIDE.restaurant_name], 'a tier with a space');

  // The person's Enterprise team opens every lead; any other team does not.
  const member = active('local', [LA[0]], { team_id: 'team-1' });
  assert.deepEqual(await seen(member), [INSIDE.restaurant_name]);
  enterpriseOwner = { tier: 'team', subscription_status: 'active' };
  assert.deepEqual(await seen(member), all);
  enterpriseOwner = { tier: 'team', subscription_status: 'canceled' };
  assert.deepEqual(await seen(member), [INSIDE.restaurant_name]);
  enterpriseOwner = { tier: 'admin' };
  assert.deepEqual(await seen(member), [INSIDE.restaurant_name]);
});

test('a failed plan read refuses', async () => {
  profileError = { message: 'down' };
  const { status, text } = await call(local, 'restaurants', 'POST', { body: {} });
  assert.equal(status, 500);
  assert.deepEqual(names(text), []);
});

test('a metro change applies on the next request', async () => {
  const handler = (await import('../src/app/api/restaurants/route.ts')).POST;
  serial += 1;
  userLeadReads = [];

  const ask = async (zips) => {
    profile = active('local', zips);
    const headers = { authorization: `Bearer token-${serial}`, 'content-type': 'application/json' };

    return names(await (await handler(new NextRequest('https://example.test/api/restaurants', { method: 'POST', headers, body: '{}' }))).text());
  };

  assert.deepEqual(await ask([]), []);
  assert.deepEqual(await ask([LA[0]]), [INSIDE.restaurant_name]);
});

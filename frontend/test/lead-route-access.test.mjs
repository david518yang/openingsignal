/**
 * Every API route that returns lead data, called once per account type with the
 * real plan gate. A denied account gets 401/403, no lead data, and no lead
 * table is read with the service role. The last test fails when a new route
 * reads a lead table and is not listed here.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { mock, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { NextRequest } from 'next/server.js';

const LEAD_ID = '10000000-0000-0000-0000-000000000001';
const SHOP_ID = '20000000-0000-0000-0000-000000000002';
const LEAD_NAME = 'Hidden Cafe';
const PAST = '2020-01-01T00:00:00Z';
const LEAD_TABLES = /restaurants|evidence|retail_leads|photo|lead_classifications|contact_enrichment_results/;

// `database` is what can_read_leads() answers. supabase/tests/lead_read_access.sql
// proves which team members get a yes.
const MEMBER = { tier: 'free', team_id: 'team-1', subscription_status: 'inactive' };

const DENIED = {
  'signed out': null,
  'no profile row': undefined,
  free: { tier: 'free', subscription_status: 'inactive' },
  'canceled pro': { tier: 'pro', subscription_status: 'canceled' },
  'expired pro': { tier: 'pro', subscription_status: 'active', subscription_cancel_at: PAST },
  'expired national': { tier: 'national', subscription_status: 'active', subscription_cancel_at: PAST },
  newsletter_advocate: { tier: 'newsletter_advocate', subscription_status: 'active' },
  'active basic': { tier: 'basic', subscription_status: 'active' },
  'active trial tier': { tier: 'trial', subscription_status: 'trialing' },
  'expired team tier': { tier: 'team', team_id: 'team-1', subscription_status: 'active', subscription_cancel_at: PAST },
  'free without a team, database says yes': { tier: 'free', subscription_status: 'inactive', database: { data: true, error: null } },
  'team member, database says no': { ...MEMBER, database: { data: false, error: null } },
  'team member, database fails': { ...MEMBER, database: { data: null, error: { message: 'down' } } },
  'team member, error with a stale yes': { ...MEMBER, database: { data: true, error: { message: 'down' } } },
};

const ALLOWED = {
  pro: { tier: 'pro', subscription_status: 'active' },
  max: { tier: 'max', subscription_status: 'trialing' },
  local: { tier: 'local', subscription_status: 'past_due' },
  regional: { tier: 'regional', subscription_status: 'active' },
  national: { tier: 'national', subscription_status: 'active' },
  'team tier': { tier: 'team', team_id: 'team-1', subscription_status: 'active' },
  'member of an Enterprise team': { ...MEMBER, database: { data: true, error: null } },
  'team member with a pro plan': { tier: 'pro', team_id: 'team-1', subscription_status: 'active' },
  admin: { tier: 'admin' },
};

let profile = null;
let userId = null;
let serviceLeadReads = [];
let userLeadReads = [];
let databaseAnswer = { data: false, error: null };

// Fields of the kinds the backend adds freely. None may reach the browser.
const INTERNAL_WORDS = 'internal words of a colleague';

const INTERNAL = {
  lead_status_reason: INTERNAL_WORDS,
  manual_edit: { actor: INTERNAL_WORDS },
  a_field_written_next_month: [{ deep: INTERNAL_WORDS }],
};

const lead = {
  ...INTERNAL,
  tags: [`batch:${INTERNAL_WORDS}`],
  restaurant_id: LEAD_ID,
  source: 'building_permits',
  retail_category: 'gift_shop',
  raw_data: { ...INTERNAL, permit_number: 'B-1', records: [{ ...INTERNAL, permit_number: 'B-1' }] },
  opening_estimate_json: { ...INTERNAL, lead_status: 'pre_open' },
  pin_estimate: { ...INTERNAL, lead_status: 'pre_open' },
  lead_analysis_json: { ...INTERNAL, brief: 'A new cafe.', operator_profile: { ...INTERNAL, operator_scale: 'independent' } },
  address_details: { ...INTERNAL, zoning: { ...INTERNAL, classification: 'C-2' } },
  id: LEAD_ID, display_eligible: true, zip_code: '90001', restaurant_name: LEAD_NAME,
  created_at: '2026-11-05T00:00:00Z', address: '1 Main St', city: 'Los Angeles', state: 'CA', latitude: 34.05, longitude: -118.24, lat: 34.05, lon: -118.24,
};

function rowsFor(table) {
  if (table === 'profiles') return profile ? [profile] : [];

  if (table === 'user_contact_enrichments') return [{ person_name: 'Maya Chen' }];

  if (/^retail_/.test(table)) return [{ ...lead, id: SHOP_ID, restaurant_id: SHOP_ID }];

  return LEAD_TABLES.test(table) ? [lead] : [];
}

function client(service) {
  return {
    auth: { getUser: async () => ({ data: { user: userId ? { id: userId, email: 'a@example.test' } : null }, error: null }) },
    rpc: async (name) => {
      if (name !== 'can_read_leads') return { data: 0, error: null };
      // The service role has no signed-in user: only the caller's token can ask.
      assert.ok(!service);

      return databaseAnswer;
    },
    from(table) {
      if (LEAD_TABLES.test(table)) (service ? serviceLeadReads : userLeadReads).push(table);
      let rows = rowsFor(table);

      const query = new Proxy(() => undefined, {
        get(_target, prop) {
          if (prop === 'then') return (ok, fail) => Promise.resolve({ data: rows, error: null, count: rows.length }).then(ok, fail);

          if (prop === 'maybeSingle' || prop === 'single') return async () => ({ data: rows[0] ?? null, error: null });

          return (column) => {
            // The next page after the only lead is empty.
            if (prop === 'gt' && column === 'id') rows = [];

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

global.fetch = async () => new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } });

delete process.env.CRM_BACKEND_URL;

delete process.env.OPENINGSIGNAL_BACKEND_URL;

const post = (body) => ({ method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json' } });

const ROUTES = [
  ['restaurants', 'GET', '?zip_code=90001'],
  ['restaurants/pins', 'GET', '?zip_code=90001'],
  ['restaurants/recently-added', 'GET', '?zip_code=90001'],
  ['restaurants/hydrate', 'POST', '', { ids: [LEAD_ID], restaurant_ids: [LEAD_ID] }],
  ['restaurants/[id]', 'GET', ''],
  ['exports/csv', 'GET', '?zip_code=90001'],
  ['exports/quota', 'GET', ''],
  ['territory-jobs/zip-count', 'GET', '?zip=90001'],
  ['territory-jobs/discover', 'POST', '', { zip: '90001' }],
  ['territory-jobs/start', 'POST', '', { zip: '90001' }],
  ['pdl/enrich', 'POST', '', { restaurantId: LEAD_ID, personName: 'Maya Chen' }],
  ['pdl/enrich/stored', 'GET', `?restaurantId=${LEAD_ID}`],
  ['integrations/crm/export', 'POST', '', { leadId: LEAD_ID }],
  ['integrations/salesforce/export', 'POST', '', { leadId: LEAD_ID }],
  ['integrations/hubspot/export', 'POST', '', { leadId: LEAD_ID }],
];

let serial = 0;

async function call([route, method, search, body, id = LEAD_ID], account) {
  const module = await import(`../src/app/api/${route}/route.ts`);
  // A new user id each time: the gate caches a grant for 30 seconds.
  serial += 1;
  userId = account === null ? null : `user-${serial}`;
  const { database = { data: false, error: null }, ...row } = account ?? {};
  databaseAnswer = database;
  profile = account ? { user_id: userId, ...row } : null;
  serviceLeadReads = [];
  userLeadReads = [];
  const init = body ? post(body) : { method: 'GET', headers: {} };

  if (userId) init.headers.authorization = `Bearer token-${serial}`;
  const response = await module[method](new NextRequest(`https://example.test/api/${route}${search}`, init), { params: { id } });

  return { status: response.status, text: await response.text() };
}

for (const route of ROUTES) {
  test(`${route[1]} /api/${route[0]} opens only with a current plan`, async () => {
    for (const [name, account] of Object.entries(DENIED)) {
      const { status, text } = await call(route, account);
      assert.equal(status, account === null ? 401 : 403, `${name}: ${text.slice(0, 200)}`);
      assert.ok(!text.includes(LEAD_NAME), name);
      assert.deepEqual(serviceLeadReads, [], name);
    }

    for (const [name, account] of Object.entries(ALLOWED)) {
      const { status, text } = await call(route, account);
      const planRefusal = status === 401 || /current plan is required|requires a current plan/i.test(text);
      assert.ok(!planRefusal, `${name}: ${status} ${text.slice(0, 200)}`);
      // The database refuses a user's token on every lead table.
      assert.deepEqual(userLeadReads.filter((table) => !table.startsWith('user_')), [], name);
    }
  });
}

// The map routes also serve shops, to admins.
const MAP_ROUTES = ROUTES.filter(([route]) => route.startsWith('restaurants'));

/** These answer with the lead itself, so an empty or failed answer proves nothing. */
const SENDS_THE_LEAD = new Set(['restaurants', 'restaurants/pins', 'restaurants/hydrate', 'restaurants/[id]']);

const RETAIL_ROUTES = MAP_ROUTES.map(([route, method, search, body]) => [
  route, method, `${search ? `${search}&` : '?'}vertical=retail`,
  body && { ids: [SHOP_ID], restaurant_ids: [SHOP_ID], vertical: 'retail' }, SHOP_ID,
]);

for (const [kind, routes] of [['restaurant', ROUTES], ['shop', RETAIL_ROUTES]]) {
  test(`no route sends an internal field of a ${kind}`, async () => {
    for (const route of routes) {
      const { text } = await call(route, ALLOWED.admin);
      assert.ok(!text.includes(INTERNAL_WORDS), `${route[0]}: ${text.slice(0, 600)}`);

      for (const field of Object.keys(INTERNAL)) assert.ok(!text.includes(field), `${route[0]}: ${field}`);

      if (SENDS_THE_LEAD.has(route[0])) assert.ok(text.includes(LEAD_NAME) && text.includes(kind === 'shop' ? SHOP_ID : LEAD_ID), `${route[0]}: ${text.slice(0, 300)}`);
    }
  });
}

// Read a lead table on purpose without the plan gate.
const OPEN_ON_PURPOSE = new Set([
  // An <img> cannot send a token; opens one photo by an unguessable id.
  'retail-photos/[id]',
]);

test('a route that reads a lead table is in this list', () => {
  const api = fileURLToPath(new URL('../src/app/api', import.meta.url));
  const listed = new Set(ROUTES.map(([route]) => route));

  const readers = readdirSync(api, { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.tsx?$/.test(file) && !/\.(guard|test)\.tsx?$/.test(file))
    .filter((file) => /restaurants_prod|restaurant_evidence_prod|retail_leads_prod|lead_photos_prod|lead_photo_occurrences_prod|retail_photos_prod|lead_classifications|contact_enrichment_results|getEligiblePinRows|requireRestaurantMapAccess/.test(readFileSync(join(api, file), 'utf8')))
    .map((file) => relative('.', file).replace(/\/?[^/]+\.tsx?$/, ''))
    .filter((route) => route !== 'territory-jobs');

  assert.ok(readers.length > 5);

  for (const route of readers) {
    assert.ok(listed.has(route) || OPEN_ON_PURPOSE.has(route), `/api/${route} reads lead data: gate it and add it to ROUTES`);
  }
});

test('the dev preview keeps its real leads out of the production build', () => {
  const page = readFileSync(new URL('../src/app/detail-panel-preview/page.tsx', import.meta.url), 'utf8');
  const staticImports = page.match(/^import .*$/gm) ?? [];
  assert.deepEqual(staticImports, ['import { notFound } from "next/navigation";']);
  assert.match(page, /if \(process\.env\.NODE_ENV !== "production"\) \{\s*const \{ default: DetailPanelPreview \} = await import\(/);
});

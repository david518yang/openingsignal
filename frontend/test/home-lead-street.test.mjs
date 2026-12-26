/**
 * A home lead's street never leaves the API, also when the row and its saved
 * records still hold it. The real routes, plan gate and allow-list run here;
 * only the database is a stand-in.
 */
import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import { NextRequest } from 'next/server.js';

const HOME_TAGS = ['home_based', 'mobile_food', 'home_concept_proven'];
const NAME = 'Example Tacos';

// Every way the fixture writes the place: street, unit, exact pin, place id, map link.
const PLACE = /alder|418|39\.7817|89\.6501|exampleplaceid|maps\.google|google\.com\/maps/i;

const TABLES = {
  food: { id: '10000000-0000-0000-0000-000000000001', table: 'restaurants_prod' },
  retail: { id: '20000000-0000-0000-0000-000000000001', table: 'retail_leads_prod' },
};

const BRIEF = 'Example Tacos cooks at 418 Alder St Apt 2 and sells at markets.';

const record = {
  title: 'Example Tacos starts this month',
  url: 'https://news.example.test/example-tacos',
  source_url: 'https://permits.example.test/find?q=418%20Alder%20St',
  permit_number: 'MFF-1',
  business_address: '418 ALDER STREET #2',
  location_street_number: '418',
  location_street_name: 'ALDER',
  location: '418 N Alder St, Springfield, IL',
  description: 'Mobile food unit parked at 418 N. Alder Street',
  lat: 39.7817,
  lon: -89.6501,
  place_id: 'exampleplaceid',
  maps_url: 'https://maps.google.com/?cid=1',
};

function leadRow(kind, tags) {
  return {
    id: TABLES[kind].id,
    lead_kind: kind,
    display_eligible: true,
    created_at: '2026-12-01T00:00:00Z',
    restaurant_name: NAME,
    dba_name: NAME,
    llc_name: '418 Alder Street LLC',
    retail_category: 'gift_shop',
    operational_status: 'pre_open',
    address: '418 Alder St Apt 2',
    city: 'Springfield',
    state: 'IL',
    zip_code: '62704',
    latitude: 39.7817,
    longitude: -89.6501,
    tags,
    address_details: { zoning: { classification: '418 Alder St: R-1' } },
    lead_analysis_json: { brief: BRIEF },
    people: [{ name: 'Ana Example', role: 'Owner', email_address: 'ana@tacos.example.test', address: '418 Alder St', source_url: 'https://www.google.com/maps/place/418+Alder+St' }],
    evidence: { building_permits: [record], google_maps: { ...record, address_match: true } },
  };
}

let rows = {};

function client() {
  return {
    auth: { getUser: async () => ({ data: { user: { id: 'admin-user', email: 'a@example.test' } }, error: null }) },
    rpc: async () => ({ data: 0, error: null }),
    from(table) {
      let found = rows[table] ?? [];

      const query = new Proxy(() => undefined, {
        get(_target, prop) {
          if (prop === 'then') return (ok, fail) => Promise.resolve({ data: found, error: null, count: found.length }).then(ok, fail);

          if (prop === 'maybeSingle' || prop === 'single') return async () => ({ data: found[0] ?? null, error: null });

          return (column) => {
            // The next page after the only lead is empty.
            if (prop === 'gt' && column === 'id') found = [];

            return query;
          };
        },
      });

      return query;
    },
  };
}

mock.module('server-only', { namedExports: {} });

mock.module('@/lib/supabase-server', { namedExports: { createServerClient: client, createServiceRoleClient: client } });

const { GET: list } = await import('../src/app/api/restaurants/route.ts');
const { GET: pins } = await import('../src/app/api/restaurants/pins/route.ts');
const { POST: hydrate } = await import('../src/app/api/restaurants/hydrate/route.ts');
const { GET: single } = await import('../src/app/api/restaurants/[id]/route.ts');
const { resetPinRowCache } = await import('../src/lib/restaurant-pins.ts');
const { buildLeadsCsv } = await import('../src/lib/csv-export.ts');
const { homeLead } = await import('../src/lib/home-based-lead.ts');

function use(kind, tags) {
  const row = leadRow(kind, tags);
  rows = {
    profiles: [{ user_id: 'admin-user', tier: 'admin' }],
    [TABLES[kind].table]: [row],
  };
  resetPinRowCache();
}

const request = (path, init = {}) =>
  new NextRequest(`https://example.test/api/restaurants${path}`, { ...init, headers: { authorization: 'Bearer token', 'content-type': 'application/json' } });

/** Each route's answer: the raw text the browser gets, and the lead in it. */
const ROUTES = {
  list: async (kind) => read(await list(request(`?zip_code=62704&vertical=${kind}`)), (body) => body.restaurants[0]),
  pins: async (kind) => read(await pins(request(`/pins?zip_code=62704&vertical=${kind}`)), (body) => body.pins[0]),
  hydrate: async (kind) => read(
    await hydrate(request('/hydrate', { method: 'POST', body: JSON.stringify({ ids: [TABLES[kind].id], vertical: kind }) })),
    (body) => body.restaurants[0]
  ),
  'single lead': async (kind) => read(
    await single(request(`/${TABLES[kind].id}?vertical=${kind}`), { params: { id: TABLES[kind].id } }),
    (body) => body
  ),
};

async function read(response, pick) {
  const text = await response.text();
  assert.equal(response.status, 200, text.slice(0, 300));

  return { text, lead: pick(JSON.parse(text)) };
}

for (const kind of ['food', 'retail']) {
  for (const [name, call] of Object.entries(ROUTES)) {
    test(`${name}, ${kind}: a home lead arrives with its labels and city, and without its street`, async () => {
      use(kind, HOME_TAGS);
      const { text, lead } = await call(kind);
      assert.equal(lead?.restaurant_name, NAME, text.slice(0, 300));
      assert.doesNotMatch(text, PLACE);
      assert.equal(lead.address, 'Springfield, IL 62704');
      assert.deepEqual(homeLead(lead)?.labels, ['Home-based', 'Mobile food']);
    });

    test(`CSV from ${name}, ${kind}: a home lead's row has the city and no street`, async () => {
      use(kind, HOME_TAGS);
      const { lead } = await call(kind);
      const csv = buildLeadsCsv([lead], { includeContacts: true });
      assert.match(csv, /Example Tacos/);
      assert.match(csv, /Springfield/);
      assert.doesNotMatch(csv, PLACE);
    });

    test(`${name}, ${kind}: any other lead keeps its street and pin`, async () => {
      use(kind, ['home_based', 'mobile_food']);
      const { lead } = await call(kind);
      assert.match(lead.address, /^418 Alder St/);
      assert.equal(lead.lat, 39.7817);
    });
  }
}

test('the saved records keep what is not a place', async () => {
  use('food', HOME_TAGS);
  const { text, lead } = await ROUTES['single lead']('food');
  assert.match(text, /https:\/\/news\.example\.test\/example-tacos/);
  assert.match(text, /MFF-1/);
  assert.match(text, /ana@tacos\.example\.test/);
  assert.equal(lead.people[0]?.name, 'Ana Example');
  assert.equal(lead.lead_analysis_json.brief, 'Example Tacos cooks at a home address and sells at markets.');
  assert.deepEqual([lead.lat, lead.lon], [39.78, -89.65]);
});

test('a street that only a saved text names is removed too', async () => {
  use('food', HOME_TAGS);
  const [row] = rows.restaurants_prod;
  // The row the backend writes: the city in place of the street.
  Object.assign(row, { address: 'Springfield, IL 62704', llc_name: null, people: [], evidence: {} });
  const { lead } = await ROUTES['single lead']('food');
  assert.equal(lead.address, 'Springfield, IL 62704');
  assert.equal(lead.lead_analysis_json.brief, 'Example Tacos cooks at a home address and sells at markets.');
});

// Each prints the address of a filing: the record, a copy of it, a property page or a map.
const RECORD_LINKS = [
  'https://bizfileonline.sos.ca.gov/api/report/GetImageByNum/123',
  'https://web.archive.org/web/2026/https://bizfileonline.sos.ca.gov/search',
  'https://www.google.com/url?q=https%3A%2F%2Fsearch.sunbiz.org%2FInquiry',
  'https://aca-prod.accela.com/SACCO/Cap/CapDetail.aspx?id=1',
  'https://data.cityofchicago.org/d/abcd-1234',
  'https://www.smcgov.org/permits/1',
  'https://www.co.kern.ca.us/permits/1',
  'https://www.bizapedia.com/ca/example-tacos.html',
  'https://www.zillow.com/homedetails/1',
  'https://maps.apple.com/?auid=1',
];

// The business or the press wrote these.
const OWN_LINKS = [
  'https://exampletacos.example.test/menu',
  'https://www.instagram.com/exampletacos',
  'https://news.example.test/example-tacos',
  'https://www.doordash.com/store/example-tacos-1',
  'https://www.bakery.us/menu',
];

const linkRow = (link) => ({
  people: [{ name: 'Ana Example', role: 'Owner', source_url: link, sources: [{ label: 'Record', url: link }] }],
  lead_analysis_json: { brief: `Ana Example runs it (see ${link}) and sells at markets.` },
  evidence: {},
});

for (const kind of ['food', 'retail']) {
  for (const [name, call] of Object.entries(ROUTES)) {
    test(`${name}, ${kind}: a home lead links to no public record`, async () => {
      for (const link of RECORD_LINKS) {
        use(kind, HOME_TAGS);
        Object.assign(rows[TABLES[kind].table][0], linkRow(link));
        const { text } = await call(kind);
        assert.ok(!text.includes(link.replace('https://', '')), `${link} is still in the answer`);
      }
    });
  }
}

test('a home lead keeps the owner, the words and the links of the business and the press', async () => {
  for (const link of OWN_LINKS) {
    use('food', HOME_TAGS);
    Object.assign(rows.restaurants_prod[0], linkRow(link));
    const { lead } = await ROUTES['single lead']('food');
    assert.equal(lead.people[0].source_url, link);
    assert.match(lead.lead_analysis_json.brief, /^Ana Example runs it \(see https:.*\) and sells at markets\.$/);
  }

  use('food', HOME_TAGS);
  Object.assign(rows.restaurants_prod[0], linkRow(RECORD_LINKS[0]));
  const { lead } = await ROUTES['single lead']('food');
  assert.equal(lead.people[0].name, 'Ana Example');
  assert.equal(lead.lead_analysis_json.brief, 'Ana Example runs it (see ) and sells at markets.');
});

test('any other lead keeps its record links', async () => {
  use('food', ['home_based']);
  Object.assign(rows.restaurants_prod[0], linkRow(RECORD_LINKS[0]));
  const { lead } = await ROUTES['single lead']('food');
  assert.equal(lead.people[0].source_url, RECORD_LINKS[0]);
});

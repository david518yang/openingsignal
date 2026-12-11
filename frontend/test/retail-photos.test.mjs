import assert from 'node:assert/strict';
import { mock, test } from 'node:test';

mock.module('server-only', { defaultExport: {} });

const { hydrateRestaurantsByIds } = await import('../src/lib/restaurant-evidence-server.ts');
const { retailPhotoDisplayUrl, serveRetailPhoto } = await import('../src/lib/retail-photo-proxy.ts');

const FOOD = '10000000-0000-4000-8000-000000000001';
const STORE = '20000000-0000-4000-8000-000000000001';
const STORE_2 = '20000000-0000-4000-8000-000000000002';
const photoId = (n) => `30000000-0000-4000-8000-00000000000${n}`;

const photo = (n, restaurant_id, rest = {}) => ({
  id: photoId(n),
  restaurant_id,
  source: 'press_coverage',
  public_url: `https://whatnow.com/${n}.jpg`,
  source_url: `https://whatnow.com/story-${n}`,
  photo_type: 'storefront',
  is_primary: false,
  is_useful: true,
  collected_at: '2026-12-01T00:00:00Z',
  ...rest,
});

const tables = {
  restaurants_prod: [{ id: FOOD, display_eligible: true, restaurant_name: 'Cafe' }],
  retail_leads_prod: [
    { id: STORE, display_eligible: true, restaurant_name: 'Salon' },
    { id: STORE_2, display_eligible: true, restaurant_name: 'Boutique' },
  ],
  restaurant_evidence_prod: [],
  retail_evidence_prod: [],
  lead_photos_prod: [
    photo(1, FOOD, { public_url: 'https://media.openingsignal.com/lead-photos/1.jpg', is_primary: true }),
    // A stale food photo on a retail id must never reach the retail lead.
    photo(2, STORE, { public_url: 'https://media.openingsignal.com/lead-photos/2.jpg' }),
  ],
  retail_photos_prod: [
    photo(3, STORE, { collected_at: '2026-12-09T00:00:00Z' }),
    photo(4, STORE, { is_primary: true, collected_at: '2026-11-01T00:00:00Z' }),
    photo(5, STORE, { collected_at: '2026-12-10T00:00:00Z' }),
    photo(6, STORE, { is_useful: false, collected_at: '2026-12-11T00:00:00Z' }),
    photo(7, STORE_2, { public_url: 'https://media.openingsignal.com/retail-photos/7.jpg', is_primary: true }),
  ],
};

function fakeClient(reads = [], failing = new Set()) {
  return {
    from(table) {
      let rows = [...tables[table]];
      const orders = [];
      const read = { table, ids: null };
      reads.push(read);

      const result = () => {
        if (failing.has(table)) return { data: null, error: { message: 'missing table' } };

        rows.sort((a, b) => {
          for (const { key, ascending } of orders) {
            if (a[key] !== b[key]) return (a[key] > b[key] ? 1 : -1) * (ascending ? 1 : -1);
          }

          return 0;
        });

        return { data: rows, error: null };
      };

      const query = {
        select: () => query,
        eq(key, value) { rows = rows.filter((row) => row[key] === value);

 return query; },
        neq(key, value) { rows = rows.filter((row) => row[key] !== value);

 return query; },
        in(key, ids) { read.ids = ids;
          rows = rows.filter((row) => ids.includes(row[key]));

 return query; },
        is: () => query,
        order(key, { ascending }) { orders.push({ key, ascending });

 return query; },
        range: () => query,
        maybeSingle: async () => ({ data: rows[0] ?? null, error: failing.has(table) ? { message: 'down' } : null }),
        then: (resolve, reject) => Promise.resolve(result()).then(resolve, reject),
      };

      return query;
    },
  };
}

const ids = (lead) => lead.photos.map((p) => p.id);

test('retail leads hydrate from retail_photos_prod only, primary first, then newest', async () => {
  const reads = [];
  const client = fakeClient(reads);

  const [salon, boutique] = await hydrateRestaurantsByIds({
    supabase: client, retailSupabase: client, isRetail: true, ids: [STORE, STORE_2],
  });

  assert.deepEqual(ids(salon), [photoId(4), photoId(5), photoId(3)]);
  assert.equal(salon.photos[0].public_url, `/api/retail-photos/${photoId(4)}`);
  assert.equal(salon.photos[0].source_url, 'https://whatnow.com/story-4');
  assert.equal(boutique.photos[0].public_url, 'https://media.openingsignal.com/retail-photos/7.jpg');

  const photoReads = reads.filter((read) => read.table.includes('photos'));
  assert.deepEqual(photoReads, [{ table: 'retail_photos_prod', ids: [STORE, STORE_2] }]);
});

test('food leads keep lead_photos_prod, untouched, and never read the retail table', async () => {
  const reads = [];
  const [cafe] = await hydrateRestaurantsByIds({ supabase: fakeClient(reads), ids: [FOOD] });

  assert.deepEqual(ids(cafe), [photoId(1)]);
  assert.equal(cafe.photos[0].public_url, 'https://media.openingsignal.com/lead-photos/1.jpg');
  assert.ok(!reads.some((read) => read.table === 'retail_photos_prod'));
});

test('a mixed batch (vertical=all) routes each lead to its own table with one read per table', async () => {
  const reads = [];
  const client = fakeClient(reads);

  const leads = await hydrateRestaurantsByIds({
    supabase: client, retailSupabase: client, ids: [STORE, FOOD, STORE_2],
  });

  assert.deepEqual(leads.map((lead) => lead.id), [STORE, FOOD, STORE_2]);
  assert.deepEqual(leads.map((lead) => ids(lead)[0]), [photoId(4), photoId(1), photoId(7)]);
  assert.ok(!ids(leads[0]).includes(photoId(2)));
  assert.deepEqual(reads.flatMap((read) => (read.table === 'retail_photos_prod' ? [read.ids] : [])), [[STORE, STORE_2]]);
});

test('a failed photo read still returns the lead', async () => {
  const warn = mock.method(console, 'warn', () => {});
  const client = fakeClient([], new Set(['retail_photos_prod']));
  const [salon] = await hydrateRestaurantsByIds({ supabase: client, isRetail: true, ids: [STORE] });
  warn.mock.restore();
  assert.deepEqual(salon.photos, []);
});

test('only safe web images get a display URL', () => {
  const url = (public_url) => retailPhotoDisplayUrl({ id: photoId(1), public_url });
  const proxied = `/api/retail-photos/${photoId(1)}`;
  assert.equal(url('https://whatnow.com/a.jpg'), proxied);
  assert.equal(url('http://static1.squarespace.com/a.jpg'), proxied);

  for (const bad of [null, '', 'javascript:alert(1)', 'https://127.0.0.1/a', 'https://[::1]/a', 'https://localhost/a', 'https://db.internal/a', 'https://a.com:8080/a', 'https://u:p@a.com/a']) {
    assert.equal(url(bad), null, String(bad));
  }
});

const png = () => new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/png' } });

async function serve(id, fetcher, client = fakeClient()) {
  return serveRetailPhoto(id, { getSupabase: () => client, fetcher });
}

test('the photo route streams the stored image and follows safe redirects', async () => {
  const seen = [];

  const res = await serve(photoId(4), async (url) => {
    seen.push(String(url));

    return seen.length === 1 ? new Response(null, { status: 302, headers: { location: 'http://cdn.example.com/x.png' } }) : png();
  });

  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'image/png');
  assert.match(res.headers.get('cache-control'), /public/);
  assert.equal((await res.arrayBuffer()).byteLength, 3);
  assert.deepEqual(seen, ['https://whatnow.com/4.jpg', 'https://cdn.example.com/x.png']);
});

test('the photo route never fetches for unknown, rejected or malformed ids', async () => {
  const never = async () => assert.fail('must not fetch');

  for (const id of [photoId(9), photoId(6), photoId(1), 'https://evil.example/a.png']) {
    assert.equal((await serve(id, never)).status, 404, id);
  }
});

test('the photo route refuses private redirects, non-images, SVG, errors and oversize files', async () => {
  const replies = {
    'private redirect': () => new Response(null, { status: 302, headers: { location: 'https://169.254.169.254/latest' } }),
    'redirect loop': () => new Response(null, { status: 302, headers: { location: '/again' } }),
    html: () => new Response('<html>', { headers: { 'content-type': 'text/html' } }),
    svg: () => new Response('<svg/>', { headers: { 'content-type': 'image/svg+xml' } }),
    expired: () => new Response('no', { status: 403 }),
    oversize: () => new Response('x', { headers: { 'content-type': 'image/png', 'content-length': '99999999' } }),
    throws: () => { throw new Error('timeout'); },
  };

  for (const [name, reply] of Object.entries(replies)) {
    const res = await serve(photoId(4), async () => reply());
    assert.equal(res.status, 502, name);
    assert.equal(res.headers.get('cache-control'), 'no-store', name);
  }
});

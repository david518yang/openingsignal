// Run from frontend/: node scripts/test-hubspot-lead.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { build } = require('esbuild');

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hubspot-lead-'));

  try {
    const outfile = path.join(dir, 'lead.cjs');
    await build({ entryPoints: ['src/lib/salesforce/lead.ts'], outfile, bundle: true, platform: 'node', format: 'cjs', plugins: [{ name: 'server-only-test', setup(builder) {
      builder.onResolve({ filter: /^server-only$/ }, () => ({ path: 'empty', namespace: 'test' }));
      builder.onLoad({ filter: /.*/, namespace: 'test' }, () => ({ contents: '', loader: 'js' }));
    } }] });
    const { canonicalLead } = require(outfile);
    const id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
    const calls = [];
    let failed = false;

    const access = async () => ({ ok: true, zipScope: null, leads: { from(table) {
      calls.push(table);

      const query = {
        select(columns) { calls.push(columns);

 return this; },
        eq(key, value) { calls.push([key, value]);

 return this; },
        is(key, value) { calls.push([key, value]);

 return this; },
        order() { return this; },
        async maybeSingle() { return { data: { id, restaurant_name: 'Cafe', instagram_handle: 'cafe' }, error: null }; },
        async limit() { return { error: failed ? { message: 'unavailable' } : null, data: [
          { id: '1', restaurant_id: id, source: 'web_presence', collected_at: '2026-09-16', raw_data: { best_website_url: 'https://cafe.example' } },
          { id: '2', restaurant_id: id, source: 'web_presence', collected_at: '2026-09-17', raw_data: { best_website_url: 'https://revoked.example', revoked_at: '2026-09-17' } },
        ] }; },
      };

 return query;
    } } });

    const result = await canonicalLead(new Request('https://example.com'), id, access, true);
    assert.equal(result.lead.instagram_handle, 'cafe');
    assert.equal(result.lead.evidence.web_presence.best_website_url, 'https://cafe.example');
    assert.ok(calls.some(c => typeof c === 'string' && c.includes('instagram_url')));
    assert.ok(calls.some(c => Array.isArray(c) && c[0] === 'display_eligible' && c[1] === true));
    assert.ok(calls.some(c => Array.isArray(c) && c[0] === 'raw_data->>revoked_at' && c[1] === null));
    failed = true;
    await assert.rejects(canonicalLead(new Request('https://example.com'), id, access, true), { code: 'lead_unavailable' });
    console.log('PASS canonical HubSpot query, Instagram columns, evidence mapping, revoked evidence, and query failure');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
})().catch(error => { console.error(error); process.exitCode = 1; });

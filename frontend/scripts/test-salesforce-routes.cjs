/** Run from frontend/: node scripts/test-salesforce-routes.cjs
 * Executes the real NextRequest/NextResponse Salesforce route handler through
 * both the CRM_BACKEND_URL proxy and the legacy local fallback. The fallback
 * exercises the auth gate, service, encryption, canonical lead mapper and
 * SupabaseStore against in-memory fixtures and Salesforce HTTP responses.
 * No server or credentials needed. The separate PostgreSQL harness verifies
 * actual SQL policies and uniqueness.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { build } = require(require.resolve('esbuild', { paths: [process.cwd()] }));
const base = process.cwd();
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'salesforce-routes-'));
const ADMIN = '20000000-0000-4000-8000-000000000001';
const NORMAL = '20000000-0000-4000-8000-000000000002';
const TEAM = '10000000-0000-4000-8000-000000000001';
const LEAD = '50000000-0000-4000-8000-000000000001';
const RECORD = '00Q000000000001AAA';
const ACCESS = 'fixture-only-access-secret';
const REFRESH = 'fixture-only-refresh-secret';
const SECRET = 'fixture-only-client-secret';
const originalEnv = { ...process.env };
const originalFetch = global.fetch;
const originalInfo = console.info;
const logs = [];
let checks = 0;
const pass = (name) => { checks++; console.log(`PASS ${name}`); };

const tables = {
 teams: [{ id: TEAM, owner_id: ADMIN }],
 profiles: [{ user_id: NORMAL, tier: 'admin', team_id: TEAM }],
 restaurants_prod: [{ id: LEAD, display_eligible: true, restaurant_name: 'Canonical Restaurant', business_entity_name: 'Canonical LLC', emails: [{address:'hello@example.com'}], operational_status: 'pre_open', people: [{name: 'Maria Garcia', role: 'owner'}], lead_analysis_json: {concept: {cuisine: ['mexican']}}, address: '1 Test St', city: 'Example', state: 'CA', zip_code: '90001', phone_numbers: [{ number: '5551234567' }] }],
 restaurant_evidence_prod: [], crm_connections: [], crm_exports: [], crm_oauth_states: [], crm_settings: [],
};

class Query {
 constructor(table, userId, service) { this.table = table; this.userId = userId; this.service = service; this.filters = []; this.mode = 'select'; this.single = false; }
 select() { return this; }
 eq(key, value) { this.filters.push(row => row[key] === value);

 return this; }
 is(key, value) { this.filters.push(row => (row[key] ?? null) === value);

 return this; }
 gt(key, value) { this.filters.push(row => row[key] > value);

 return this; }
 lt(key, value) { this.filters.push(row => row[key] < value);

 return this; }
 order() { return this; }
 limit() { return this; }
 maybeSingle() { this.single = true;

 return this; }
 insert(value) { this.mode = 'insert'; this.value = value;

 return this; }
 update(value) { this.mode = 'update'; this.value = value;

 return this; }
 upsert(value) { this.mode = 'upsert'; this.value = value;

 return this; }
 delete() { this.mode = 'delete';

 return this; }
 then(resolve, reject) { return Promise.resolve().then(() => this.run()).then(resolve, reject); }
 run() {
  assert.ok(tables[this.table], `unexpected table ${this.table}`);

  if (this.table.startsWith('crm_') || this.table === 'teams') assert.equal(this.service, true, 'private store must use service role');

  if (this.table === 'restaurants_prod' || this.table === 'restaurant_evidence_prod') assert.equal(this.userId, ADMIN, 'canonical lead must use authenticated user client');
  let rows = tables[this.table].filter(row => this.filters.every(f => f(row)));

  if (this.mode === 'insert') {
   if (this.table === 'crm_connections' && tables[this.table].some(row => row.team_id === this.value.team_id && (row.provider || 'salesforce') === (this.value.provider || 'salesforce'))) return { data: null, error: { code: '23505' } };

   if (this.table === 'crm_exports' && tables[this.table].some(row => row.team_id === this.value.team_id && row.crm_connection_id === this.value.crm_connection_id && row.opening_signal_lead_id === this.value.opening_signal_lead_id)) return { data: null, error: { code: '23505' } };
   const saved = structuredClone(this.value);

   if (this.table === 'crm_connections') saved.provider = saved.provider || 'salesforce';
   tables[this.table].push(saved); rows = [saved];
  }

  if (this.mode === 'upsert') {
   const saved = structuredClone(this.value);
   const existing = tables[this.table].find(row => row.team_id === saved.team_id);

   if (existing) Object.assign(existing, saved);
   else tables[this.table].push(saved);
   rows = [existing || saved];
  }

  if (this.mode === 'update') rows.forEach(row => Object.assign(row, this.value));

  if (this.mode === 'delete') tables[this.table] = tables[this.table].filter(row => !rows.includes(row));

  return { data: structuredClone(this.single ? rows[0] ?? null : rows), error: null };
 }
}

function client(token, service = false) {
 const userId = token === 'admin-jwt' ? ADMIN : token === 'normal-jwt' ? NORMAL : null;

 return {
  auth: { getUser: async () => ({ data: { user: userId ? { id: userId, user_metadata: { tier: 'admin', team_id: TEAM } } : null }, error: null }) },
  from: table => new Query(table, userId, service),
  rpc: async (name, args) => {
   assert.equal(service, true);

   if (name === 'crm_lock_provider_connection') {
    const row = tables.crm_connections.find(row => row.team_id === args.p_team_id && (row.provider || 'salesforce') === args.p_provider && !row.operation_id);

    if (row) row.operation_id = args.p_operation_id;

    return { data: row ? [structuredClone(row)] : [], error: null };
   }

   assert.equal(name, 'crm_lock_connection');
   const row = tables.crm_connections.find(row => row.team_id === args.p_team_id && (row.provider || 'salesforce') === 'salesforce' && !row.operation_id);

   if (row) row.operation_id = args.p_operation_id;

   return { data: row ? [structuredClone(row)] : [], error: null };
  },
 };
}

(async () => {
 Object.assign(process.env, { NEXT_PUBLIC_APP_URL: 'http://localhost:3000', SALESFORCE_REDIRECT_URI: 'http://localhost:3000/api/integrations/salesforce/callback', SALESFORCE_CLIENT_ID: 'fixture-client', SALESFORCE_CLIENT_SECRET: SECRET, SALESFORCE_TOKEN_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64'), SALESFORCE_LOGIN_BASE_URL: 'https://login.salesforce.com', SALESFORCE_API_VERSION: '67.0', SALESFORCE_ADMIN_USER_IDS: ADMIN, SALESFORCE_PILOT_TEAM_ID: TEAM });
 delete process.env.SALESFORCE_COOKIE_DOMAIN;
 global.__salesforceRouteTest = { user: token => client(token), service: () => client(null, true) };

 const fixturePlugin = { name: 'fixture-boundaries', setup(builder) {
  builder.onResolve({ filter: /^server-only$/ }, () => ({ path: 'empty', namespace: 'fixture' }));
  builder.onLoad({ filter: /.*/, namespace: 'fixture' }, () => ({ contents: '', loader: 'js' }));
  builder.onResolve({ filter: /^next\/server$/ }, () => ({ path: require.resolve('next/server', { paths: [base] }), external: true }));
  builder.onLoad({ filter: /supabase-server\.ts$/ }, () => ({ contents: 'export const createServerClient = token => globalThis.__salesforceRouteTest.user(token); export const createServiceRoleClient = () => globalThis.__salesforceRouteTest.service();', loader: 'js' }));
  builder.onLoad({ filter: /server-plan-access\.ts$/ }, () => ({ contents: 'export const requireRestaurantMapAccess = () => { throw new Error("Pilot unexpectedly entered billing gate"); };', loader: 'js' }));
 } };

 const buildOptions = { bundle: true, platform: 'node', format: 'cjs', tsconfig: path.join(base, 'tsconfig.json'), plugins: [fixturePlugin] };
 await build({ entryPoints: [path.join(base, 'src/lib/salesforce/server.ts')], outfile: path.join(temporary, 'salesforce-routes.cjs'), ...buildOptions });
 await build({ entryPoints: [path.join(base, 'src/lib/crm/server.ts')], outfile: path.join(temporary, 'crm-routes.cjs'), ...buildOptions });
 const { handleSalesforce } = require(path.join(temporary, 'salesforce-routes.cjs'));
 const { handleCrm } = require(path.join(temporary, 'crm-routes.cjs'));
 const { NextRequest } = require(require.resolve('next/server', { paths: [base] }));
 let tokenPosts = 0, leadPosts = 0, expectedChallenge;
 global.fetch = async (input, init) => {
  const url = String(input);
  assert.ok(init.signal, 'Salesforce requests need timeouts');
  assert.equal(init.redirect, 'error');

  if (url === 'https://login.salesforce.com/services/oauth2/token') {
   tokenPosts++; const params = new URLSearchParams(init.body);
   assert.equal(params.get('grant_type'), 'authorization_code'); assert.equal(params.get('code'), 'fixture-code');
   assert.equal(params.get('client_secret'), SECRET); assert.equal(params.get('redirect_uri'), process.env.SALESFORCE_REDIRECT_URI);
   const challenge = require('node:crypto').createHash('sha256').update(params.get('code_verifier')).digest('base64url'); assert.equal(challenge, expectedChallenge);

   return Response.json({ access_token: ACCESS, refresh_token: REFRESH, instance_url: 'https://fixture.my.salesforce.com', id: 'https://login.salesforce.com/id/00D000000000001AAA/005000000000001AAA', scope: 'api refresh_token' });
  }

  if (url === 'https://fixture.my.salesforce.com/services/data/v67.0/sobjects/Lead/') {
   leadPosts++; assert.equal(init.headers.Authorization, `Bearer ${ACCESS}`);
   const payload = JSON.parse(init.body); assert.equal(payload.Company, 'Canonical LLC'); assert.equal(payload.Email, 'hello@example.com'); assert.equal(payload.LastName, 'Canonical Restaurant'); assert.equal(payload.Phone, '5551234567'); assert.equal(payload.operational_status__c, 'pre open'); assert.equal(payload.Owner_Name__c, 'Maria Garcia'); assert.equal(payload.Cuisine__c, 'Mexican'); assert.equal(payload.LeadSource, 'OpeningSignal'); assert.equal(payload.Street, '1 Test St'); assert.equal(payload.City, 'Example'); assert.equal(payload.PostalCode, '90001'); assert.equal(payload.StateCode, 'CA'); assert.equal(payload.CountryCode, 'US'); assert.doesNotMatch(payload.Description, /5551234567|hello@example.com|Cuisine|Not available/);

   return Response.json({ id: RECORD, success: true }, { status: 201 });
  }

  throw new Error(`Unexpected outbound request blocked: ${url}`);
 };

 console.info = (...args) => logs.push(args);

 async function call(action, token, body, query = '', cookie) {
  const request = new NextRequest(`http://localhost:3000/api/integrations/salesforce/${action}${query}`, { method: body ? 'POST' : 'GET', headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(cookie ? { Cookie: cookie } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const response = await handleSalesforce(action, request);
  const raw = await response.text();

  for (const secret of [ACCESS, REFRESH, SECRET, 'admin-jwt', 'normal-jwt']) assert.ok(!raw.includes(secret) && !JSON.stringify([...response.headers]).includes(secret), 'secret leaked into HTTP response');

  return { response, body: raw ? JSON.parse(raw) : null };
 }

 async function callCrmExport(token, body) {
  const request = new NextRequest('http://localhost:3000/api/integrations/crm/export', { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const response = await handleCrm('export', request);
  const raw = await response.text();

  for (const secret of [ACCESS, REFRESH, SECRET, 'admin-jwt', 'normal-jwt']) assert.ok(!raw.includes(secret) && !JSON.stringify([...response.headers]).includes(secret), 'secret leaked into CRM response');

  return { response, body: raw ? JSON.parse(raw) : null };
 }

 for (const action of ['status', 'connect', 'export', 'disconnect']) assert.equal((await call(action)).response.status, 401);
 pass('all authenticated endpoints reject missing authentication');
 assert.equal((await call('connect', 'invalid-jwt')).response.status, 401); pass('invalid bearer rejected');
 const hidden = await call('status', 'normal-jwt'); assert.equal(hidden.response.status, 200); assert.equal(hidden.body.featureEnabled, false); assert.equal(hidden.body.connected, false); assert.equal(hidden.body.export, null);

 for (const action of ['connect', 'export', 'disconnect']) assert.equal((await call(action, 'normal-jwt', { leadId: LEAD, teamId: TEAM, tier: 'admin' })).response.status, 403);
 assert.equal(tables.crm_oauth_states.length, 0); pass('normal authenticated admin-tier/team spoof remains hidden and actions forbidden');
 assert.equal((await call('status', 'admin-jwt')).body.featureEnabled, true); pass('allowlisted owner admitted without billing gate');
 const owner = tables.teams[0].owner_id; tables.teams[0].owner_id = NORMAL; const wrongOwner = await call('connect', 'admin-jwt'); assert.equal(wrongOwner.response.status, 503); assert.equal(wrongOwner.body.code, 'pilot_not_configured'); tables.teams[0].owner_id = owner; pass('allowlist cannot bypass configured pilot team ownership');
 process.env.SALESFORCE_ADMIN_USER_IDS = ''; assert.equal((await call('status', 'admin-jwt')).body.featureEnabled, false); assert.equal((await call('connect', 'admin-jwt')).response.status, 403); process.env.SALESFORCE_ADMIN_USER_IDS = ADMIN; pass('missing allowlist fails closed');
 const noConnection = await call('export', 'admin-jwt', { leadId: LEAD }); assert.equal(noConnection.response.status, 409); assert.equal(noConnection.body.code, 'no_connection'); pass('export without connection gives useful conflict');
 const connect = await call('connect', 'admin-jwt'); assert.equal(connect.response.status, 200);
 const authorization = new URL(connect.body.authorizationUrl); expectedChallenge = authorization.searchParams.get('code_challenge'); assert.equal(authorization.origin, 'https://login.salesforce.com'); assert.equal(authorization.searchParams.get('code_challenge_method'), 'S256'); assert.equal(authorization.searchParams.get('scope'), 'api refresh_token'); assert.equal(authorization.searchParams.get('redirect_uri'), process.env.SALESFORCE_REDIRECT_URI);
 const setCookie = connect.response.headers.get('set-cookie'); assert.match(setCookie, /HttpOnly/i); assert.match(setCookie, /SameSite=lax/i); assert.match(setCookie, /Max-Age=600/i); const cookie = setCookie.split(';')[0];
 pass('connect returns PKCE URL and short-lived HttpOnly binding cookie');
 const invalid = await call('callback', null, null, '?code=fixture-code&state=wrong', cookie); assert.equal(invalid.response.status, 303); assert.equal(new URL(invalid.response.headers.get('location')).searchParams.get('salesforce'), 'invalid_state'); assert.equal(tokenPosts, 0); pass('wrong state clean error redirect without token exchange');
 const callbackQuery = `?code=fixture-code&state=${authorization.searchParams.get('state')}`;
 const callback = await call('callback', null, null, callbackQuery, cookie); assert.equal(callback.response.status, 303); assert.equal(callback.response.headers.get('location'), 'http://localhost:3000/settings/integrations?salesforce=connected'); assert.match(callback.response.headers.get('set-cookie'), /Max-Age=0/i); assert.equal(tokenPosts, 1);
 assert.equal(tables.crm_connections.length, 1); const saved = tables.crm_connections[0]; assert.equal(saved.team_id, TEAM); assert.equal(saved.connected_by_user_id, ADMIN); assert.equal(saved.salesforce_org_id, '00D000000000001AAA'); assert.ok(saved.access_token_encrypted.startsWith('v1.')); assert.ok(saved.refresh_token_encrypted.startsWith('v1.')); assert.ok(!JSON.stringify(saved).includes(ACCESS));
 pass('callback validates PKCE exchange and saves encrypted org connection with clean redirect');
 const replay = await call('callback', null, null, callbackQuery, cookie); assert.equal(new URL(replay.response.headers.get('location')).searchParams.get('salesforce'), 'invalid_state'); assert.equal(tokenPosts, 1); pass('callback state single-use');
 assert.equal((await call('export', 'admin-jwt', { leadId: 'invalid' })).response.status, 404); assert.equal((await call('export', 'admin-jwt', { leadId: LEAD, Company: 'Browser spoof' })).response.status, 400); pass('invalid lead and browser field spoof rejected');
 const exported = await callCrmExport('admin-jwt', { leadId: LEAD }); assert.equal(exported.response.status, 200); assert.equal(exported.body.provider, 'salesforce'); assert.equal(exported.body.recordId, RECORD); assert.equal(exported.body.status, 'exported'); assert.equal(leadPosts, 1); assert.equal(tables.crm_exports.length, 1); assert.equal(tables.crm_exports[0].status, 'exported'); pass('shared CRM fallback creates one Salesforce Lead and receipt');
 const repeated = await call('export', 'admin-jwt', { leadId: LEAD }); assert.equal(repeated.body.recordId, RECORD); assert.equal(repeated.body.alreadyExported, true); assert.equal(leadPosts, 1); assert.equal(tables.crm_exports.length, 1); pass('repeat export reuses persisted receipt with no second Salesforce POST');
 const status = await call('status', 'admin-jwt', null, `?leadId=${LEAD}`); assert.equal(status.body.connected, true); assert.equal(status.body.export.recordId, RECORD); assert.equal(status.response.headers.get('cache-control'), 'no-store'); assert.ok(!JSON.stringify(status.body).includes('encrypted')); pass('status readback contains only safe connected/export metadata');
 assert.equal((await call('status', 'normal-jwt', null, `?leadId=${LEAD}`)).body.export, null); pass('normal user cannot observe pilot export');

 for (const secret of [ACCESS, REFRESH, SECRET, 'fixture-code', 'admin-jwt', 'normal-jwt']) assert.ok(!JSON.stringify(logs).includes(secret), 'secret leaked in telemetry'); pass('HTTP responses and telemetry contain no secrets');

 process.env.CRM_BACKEND_URL = 'https://crm.example.test';
 const proxyCalls = [];
 global.fetch = async (input, init) => {
  const url = new URL(String(input));
  proxyCalls.push({ url, init, body: init.body ? JSON.parse(init.body) : null });
  assert.equal(url.origin, 'https://crm.example.test');
  assert.equal(init.redirect, 'manual');
  assert.equal(init.cache, 'no-store');

  if (url.pathname === '/api/integrations/salesforce/callback') return new Response(null, { status: 302, headers: { Location: 'http://localhost:3000/settings/integrations?salesforce=connected' } });

  return Response.json({ ok: true, proxied: true });
 };

 assert.equal((await call('status', 'admin-jwt', null, `?leadId=${LEAD}`)).body.proxied, true);
 assert.equal((await call('connect', 'admin-jwt')).body.proxied, true);
 const proxyCallback = await call('callback', null, null, '?code=backend-code&state=backend-state', 'os_salesforce_oauth=backend-cookie');
 assert.equal(proxyCallback.response.status, 302);
 assert.equal(proxyCallback.response.headers.get('location'), 'http://localhost:3000/settings/integrations?salesforce=connected');
 assert.equal((await call('disconnect', 'admin-jwt', {})).body.proxied, true);
 assert.equal((await call('export', 'admin-jwt', { leadId: LEAD })).body.proxied, true);
 assert.deepEqual(proxyCalls.map(call => call.url.pathname), [
  '/api/integrations/salesforce/status',
  '/api/integrations/salesforce/connect',
  '/api/integrations/salesforce/callback',
  '/api/integrations/salesforce/disconnect',
  '/api/integrations/crm/export',
 ]);
 assert.equal(proxyCalls[0].url.searchParams.get('leadId'), LEAD);
 assert.equal(proxyCalls[0].init.headers.get('authorization'), 'Bearer admin-jwt');
 assert.equal(proxyCalls[2].init.headers.get('cookie'), 'os_salesforce_oauth=backend-cookie');
 assert.deepEqual(proxyCalls[3].body, {});
 assert.deepEqual(proxyCalls[4].body, { leadId: LEAD });
 pass('CRM_BACKEND_URL proxies Salesforce OAuth, status, disconnect, and shared export paths');
 console.log(`${checks} Salesforce route checks passed (mocked boundaries; no live OAuth or database)`);
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => { console.info = originalInfo; global.fetch = originalFetch; delete global.__salesforceRouteTest;

 for (const key of Object.keys(process.env)) if (!(key in originalEnv)) delete process.env[key]; Object.assign(process.env, originalEnv); fs.rmSync(temporary, { recursive: true, force: true }); });

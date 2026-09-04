// Run against a local dev server. All auth, profile and lead requests are mocked;
// this test cannot change real accounts or lead records.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import puppeteer from 'puppeteer';
import nextEnv from '@next/env';
nextEnv.loadEnvConfig(process.cwd());
const baseUrl = process.env.SORT_TEST_URL || 'http://127.0.0.1:3100';
const supabaseHost = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname;
const user = { id: '00000000-0000-4000-8000-000000000001', email: 'sort-test@example.invalid', user_metadata: {}, app_metadata: {}, aud: 'authenticated' };
const session = { access_token: 'test-access-token', refresh_token: 'test-refresh-token', expires_at: Math.floor(Date.now()/1000)+3600, expires_in: 3600, token_type: 'bearer', user };
const profile = { user_id: user.id, tier: 'admin', industry: ['POS'], zipcodes: ['90001'], map_access_granted_at: '2026-01-01', subscription_status: 'active' };
const leads = [
  { id: 'old', restaurant_name: 'Older Filing Cafe', latest_official_filing_date: '2026-07-01', display_priority: 1 },
  { id: 'undated', restaurant_name: 'Undated Cafe', latest_official_filing_date: null, display_priority: 2 },
  { id: 'new', restaurant_name: 'Newest Filing Cafe', latest_official_filing_date: '2026-09-02', display_priority: 3 },
].map(r => ({ ...r, dba_name: r.restaurant_name, address: '100 Test St', city: 'Los Angeles', zip_code: '90001', operational_status: 'pre_open', created_at: '2026-08-01', updated_at: '2026-09-03', people: [], phone_numbers: [], emails: [], tags: [], lat: null, lon: null }));
const expected = ['Newest Filing Cafe', 'Older Filing Cafe', 'Undated Cafe'];
const browser = await chromium.launch({ executablePath: puppeteer.executablePath(), headless: true });
await mkdir('../artifacts/latest-permit-sort', { recursive: true });
try {
  for (const width of [1440, 390]) {
    const context = await browser.newContext({ viewport: { width, height: 1000 } });
    await context.addInitScript(({ key, session }) => localStorage.setItem(key, JSON.stringify(session)), { key: `sb-${supabaseHost.split('.')[0]}-auth-token`, session });
    const requests = [];
    let pinRequests = 0;
    let delayNextSorted = false;
    let releaseSorted;
    await context.route('**/*', async route => {
      const url = new URL(route.request().url());
      const json = value => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(value) });
      if (url.hostname === supabaseHost) {
        if (url.pathname.includes('/auth/')) return json(user);
        if (url.pathname.includes('/profiles')) return json(profile);
        if (url.pathname.includes('/rpc/')) return json(0);
        return json([]);
      }
      if (url.pathname === '/api/restaurants') {
        const params = route.request().postDataJSON();
        requests.push(params);
        if (params.sort_by === 'latest_permit_date' && delayNextSorted) {
          delayNextSorted = false;
          await new Promise(resolve => { releaseSorted = resolve; });
        }
        // Deliberately unordered: the browser must apply the selected sort,
        // including after a merged or out-of-order response.
        const restaurants = leads;
        return json({ restaurants, total: 3, page: 1, per_page: 1000, total_pages: 1, filters: { zip_code_options: ['90001'] } });
      }
      if (url.pathname === '/api/restaurants/pins') {
        pinRequests += 1;
        return json({ pins: [], total: 3, zip_code_options: ['90001'] });
      }
      if (url.pathname.startsWith('/api/')) return json({ restaurants: [], ids: [], team: null });
      if (url.hostname === 'api.mapbox.com' && url.pathname.includes('/styles/')) return json({ version: 8, sources: {}, layers: [] });
      if (url.origin !== new URL(baseUrl).origin) return route.abort();
      return route.continue();
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(`${baseUrl}/restaurantmap`);
    const pill = page.getByRole('button', { name: 'Latest permit date', exact: true });
    await pill.waitFor({ timeout: 15000 }).catch(async error => { console.log('Page:', page.url(), (await page.locator('body').innerText()).slice(0,1600), 'Errors:', errors); throw error; });
    if (width < 768) await page.getByRole('button', { name: 'List', exact: true }).click();
    const headings = () => page.locator('h3[title]:visible').allTextContents();
    const waitOrder = async expected => {
      await page.waitForFunction(expected => JSON.stringify([...document.querySelectorAll('h3[title]')].filter(e => e.getBoundingClientRect().width > 0).map(e => e.textContent.trim())) === JSON.stringify(expected), expected);
      assert.deepEqual((await headings()).map(s=>s.trim()), expected);
    };
    await waitOrder(leads.map(r=>r.restaurant_name));
    const initialPinRequests = pinRequests;
    console.log(`${width}px: initial leads loaded`);
    await pill.click();
    await waitOrder(expected);
    assert.equal(await pill.getAttribute('aria-pressed'), 'true');
    assert.equal(requests.at(-1).sort_by, 'latest_permit_date');
    assert.deepEqual(requests.at(-1).zip_code, ['90001']);
    assert.equal(pinRequests, initialPinRequests, 'Sorting must not reload unchanged map pins');
    assert.equal(await page.getByText('Official filing · Sep 2, 2026', { exact: true }).filter({ visible: true }).count(), 1);
    assert.equal(await page.getByText('No dated official filing', { exact: true }).filter({ visible: true }).count(), 1);
    await page.screenshot({ path: `../artifacts/latest-permit-sort/${width}.png` });
    // Dropdown changes clear the pill, and selecting the option activates it.
    const select = page.getByRole('combobox').first();
    await select.click();
    await page.getByRole('option', { name: 'Name A-Z', exact: true }).click();
    await waitOrder(expected);
    assert.equal(await pill.getAttribute('aria-pressed'), 'false');
    await select.click();
    await page.getByRole('option', { name: 'Latest permit date', exact: true }).click();
    await waitOrder(expected);
    assert.equal(await pill.getAttribute('aria-pressed'), 'true');
    await page.getByRole('button', { name: 'Recently Updated', exact: true }).click();
    assert.equal(await pill.getAttribute('aria-pressed'), 'false');
    await page.getByRole('button', { name: 'Clear', exact: true }).click();
    await waitOrder(leads.map(r=>r.restaurant_name));
    // A slow sorted response must not replace results after switching back.
    delayNextSorted = true;
    await pill.click();
    await page.waitForFunction(() => document.body.innerText.includes('Loading'));
    const deadline = Date.now() + 5000;
    while (!releaseSorted && Date.now() < deadline) await new Promise(resolve=>setTimeout(resolve,10));
    assert.equal(typeof releaseSorted, 'function', 'Sorted request should be pending');
    await pill.click();
    await waitOrder(leads.map(r=>r.restaurant_name));
    releaseSorted();
    await page.waitForTimeout(150);
    await waitOrder(leads.map(r=>r.restaurant_name));
    assert.deepEqual(errors, []);
    assert.equal(pinRequests, initialPinRequests, 'Sort toggles must reuse map pins');
    // Clearing territory also clears pins. Re-selecting the old territory
    // must fetch them again rather than reuse an invalidated cache marker.
    await page.getByRole('button', { name: /^Filters/ }).filter({ visible: true }).first().click();
    await page.getByRole('button', { name: 'Remove 90001', exact: true }).click();
    await page.waitForFunction(() => document.querySelectorAll('h3[title]').length === 0);
    const restoredPins = page.waitForResponse(response => new URL(response.url()).pathname === '/api/restaurants/pins');
    const zipInput = page.getByPlaceholder('e.g., 90210 90211 90212');
    await zipInput.fill('90001');
    await zipInput.press('Enter');
    await restoredPins;
    await waitOrder(leads.map(r=>r.restaurant_name));
    assert.equal(pinRequests, initialPinRequests + 1, 'Restoring a cleared territory must reload pins');
    assert.deepEqual(errors, []);
    console.log(`${width}px: pill, dropdown, unordered response, visible filing dates, territory, pin reuse and invalidation, clear, competing sort, stale response passed`);
    await context.close();
  }
} finally { await browser.close(); }

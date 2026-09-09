/** Real SettingsPanel with mocked auth/API boundaries; no live credentials. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { build } = require('esbuild');
const { chromium } = require('playwright');
const base = process.cwd();
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'settings-browser-'));
(async () => {
  let browser;
  try {
    await build({
      stdin: { contents: `import React from 'react'; import {createRoot} from 'react-dom/client'; import SettingsPanel from '${base}/src/components/settings/SettingsPanel'; import {DetailPanelHeader} from '${base}/src/components/detail-panel/DetailPanelHeader'; import SalesforceExportButton from '${base}/src/components/integrations/SalesforceExportButton'; import {TooltipProvider} from '${base}/src/components/ui/tooltip'; const root=createRoot(document.getElementById('root')); root.render(<SettingsPanel/>); window.showLead=()=>root.render(<TooltipProvider><DetailPanelHeader restaurant={{id:'11111111-1111-4111-8111-111111111111',restaurant_name:'Test Restaurant',city:'Austin',state:'TX',operational_status:'opening_soon',opening_estimate_json:{lead_status:'active'},estimated_opening_start:'2026-12-01',pipeline_stage:'new'}} isSaved={false} isSavePending={false} onToggleSaved={()=>{}} isHydrating={false} hydrationError={null} extraAction={<SalesforceExportButton leadId='11111111-1111-4111-8111-111111111111' inline/>}/></TooltipProvider>);`, loader: 'tsx', resolveDir: base },
      bundle: true, platform: 'browser', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"development"' },
      outfile: path.join(temporary, 'bundle.js'), tsconfig: path.join(base, 'tsconfig.json'),
      plugins: [{ name: 'mock-settings-boundaries', setup(b) {
        b.onLoad({ filter: /usePaidStatus\.tsx?$/ }, () => ({ loader: 'js', contents: `export const usePaidStatus=()=>({user:{id:'11111111-1111-4111-8111-111111111111',email:'admin@example.test'},isPaid:true,isLoaded:true,userTier:'admin',teamInfo:null,subscriptionStatus:null});` }));
        b.onLoad({ filter: /supabase-client\.ts$/ }, () => ({ loader: 'js', contents: `export const getSupabaseClient=()=>({auth:{getSession:async()=>({data:{session:{access_token:'mock-test-jwt'}}})},from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{tier:'admin',team_id:null,subscription_status:null}})})})})});` }));
      } }],
    });
    execFileSync(process.execPath, [require.resolve('tailwindcss/lib/cli.js'), '-i', 'src/app/globals.css', '-o', path.join(temporary, 'styles.css'), '--minify'], { cwd: base, stdio: 'pipe' });
    browser = await chromium.launch({ headless: true, ...(process.env.CHROMIUM_EXECUTABLE ? { executablePath: process.env.CHROMIUM_EXECUTABLE } : {}) });
    const page = await browser.newPage({ viewport: { width: 1100, height: 950 } });
    const errors = [];
    page.on('pageerror', error => { errors.push(error.message); console.error(error.message); });
    let enabled = true, connected = true, reconnect = false, disconnects = 0;
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin !== 'http://localhost:3339') return route.abort();
      if (url.pathname === '/settings') return route.fulfill({ contentType: 'text/html', body: '<link rel="stylesheet" href="/styles.css"><script>window.process={env:{NODE_ENV:"development"}}</script><main class="min-h-screen bg-slate-50 px-4 py-10"><div id="root" class="mx-auto max-w-2xl"></div></main><script src="/bundle.js"></script>' });
      if (url.pathname === '/styles.css') return route.fulfill({ contentType: 'text/css', body: fs.readFileSync(path.join(temporary, 'styles.css')) });
      if (url.pathname === '/bundle.js') return route.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(path.join(temporary, 'bundle.js')) });
      if (url.pathname.endsWith('/status')) return route.fulfill({ json: { featureEnabled: enabled, connected, requiresReconnect: reconnect, canManage: true, teamAvailable: true } });
      if (url.pathname.endsWith('/disconnect')) {
        assert.equal(route.request().headers().authorization, 'Bearer mock-test-jwt');
        connected = false; disconnects++;
        return route.fulfill({ json: { disconnected: true } });
      }
      if (url.pathname.endsWith('/connect')) return route.fulfill({ json: { authorizationUrl: 'http://localhost:3339/oauth-start' } });
      return route.fulfill({ status: 200, body: 'Mock OAuth destination' });
    });
    await page.goto('http://localhost:3339/settings');
    await page.getByRole('status', { name: 'Salesforce Connected' }).waitFor();
    assert.equal(await page.locator('#integrations svg').count(), 1);
    assert.equal(await page.locator('a[href="/settings/integrations"]').count(), 0);
    assert.equal(await page.getByRole('heading', { name: 'Account', exact: true }).count(), 1);
    console.log('PASS Settings shows Salesforce logo and green Connected pill inline');
    if (process.env.SETTINGS_SCREENSHOT_DIR) {
      fs.mkdirSync(process.env.SETTINGS_SCREENSHOT_DIR, { recursive: true });
      await page.screenshot({ path: path.join(process.env.SETTINGS_SCREENSHOT_DIR, 'settings-desktop.png'), fullPage: true });
    }
    await page.setViewportSize({ width: 375, height: 812 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    if (process.env.SETTINGS_SCREENSHOT_DIR) await page.screenshot({ path: path.join(process.env.SETTINGS_SCREENSHOT_DIR, 'settings-mobile.png'), fullPage: true });
    console.log('PASS mobile settings fit without horizontal overflow');
    await page.getByRole('button', { name: 'Disconnect', exact: true }).click();
    await page.getByRole('button', { name: 'Connect', exact: true }).waitFor();
    assert.equal(disconnects, 1);
    assert.equal(await page.getByRole('status', { name: 'Salesforce Connected' }).count(), 0);
    console.log('PASS disconnect updates inline status and exposes Connect');
    await page.goto('http://localhost:3339/settings?salesforce=connected');
    await page.getByRole('status', { name: 'Salesforce Not connected' }).waitFor();
    await page.getByText('Salesforce returned successfully, but the connection could not be verified. Check the connection status before trying again.').waitFor();
    assert.equal(await page.getByText('Salesforce connection saved.', { exact: true }).count(), 0);
    connected = true;
    await page.getByRole('button', { name: 'Check connection', exact: true }).click();
    await page.getByRole('status', { name: 'Salesforce Connected' }).waitFor();
    await page.getByText('Salesforce connection saved.', { exact: true }).waitFor();
    console.log('PASS OAuth success notice waits for verified status and retry recovers');
    connected = true; reconnect = true;
    await page.reload();
    await page.getByRole('button', { name: 'Reconnect', exact: true }).waitFor();
    assert.equal(await page.getByRole('status', { name: 'Salesforce Connected' }).count(), 0);
    await page.getByRole('button', { name: 'Reconnect', exact: true }).click();
    await page.waitForURL('http://localhost:3339/oauth-start');
    console.log('PASS expired connection offers working inline reconnect');
    enabled = false;
    await page.goto('http://localhost:3339/settings');
    await page.getByRole('heading', { name: 'Account', exact: true }).waitFor();
    assert.equal(await page.locator('#integrations').count(), 0);
    enabled = true; connected = true; reconnect = false;
    await page.evaluate(() => window.showLead());
    const save = page.getByRole('button', { name: 'Save location', exact: true });
    const exportButton = page.getByRole('button', { name: 'Export to Salesforce', exact: true });
    await exportButton.waitFor();
    for (const width of [448, 375]) {
      await page.setViewportSize({ width, height: 812 });
      const saveBox = await save.boundingBox(), exportBox = await exportButton.boundingBox();
      assert.equal(saveBox.height, 24);
      assert.equal(exportBox.height, saveBox.height);
      assert.equal(exportBox.y, saveBox.y);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      if (process.env.SETTINGS_SCREENSHOT_DIR) await page.screenshot({ path: path.join(process.env.SETTINGS_SCREENSHOT_DIR, `lead-actions-${width}.png`), fullPage: true });
    }
    connected = false;
    await page.goto('http://localhost:3339/settings');
    await page.evaluate(() => window.showLead());
    const unavailable = page.getByLabel('Export to Salesforce unavailable', { exact: true });
    await unavailable.waitFor();
    assert.equal(await page.getByRole('button', { name: 'Export to Salesforce', exact: true }).isDisabled(), true);
    assert.equal(await page.getByText('Connect Salesforce before exporting leads.', { exact: true }).count(), 0);
    await unavailable.hover();
    await page.getByRole('tooltip').filter({ hasText: 'Connect Salesforce before exporting leads.' }).waitFor();
    await page.mouse.move(0, 0);
    await page.keyboard.press('Escape');
    await unavailable.focus();
    await page.getByRole('tooltip').filter({ hasText: 'Connect Salesforce before exporting leads.' }).waitFor();
    console.log('PASS disconnected Export stays disabled with guidance only on hover/focus');
    assert.deepEqual(errors, []);
    console.log('PASS Save and Salesforce Export share uniform height and row without overflow');
    console.log('PASS accounts without feature access have no integration section');
  } finally {
    await browser?.close();
    fs.rmSync(temporary, { recursive: true, force: true });
  }
})().catch(error => { console.error(error); process.exit(1); });

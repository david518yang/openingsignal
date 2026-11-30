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
const hubspotLogo = fs.readFileSync(path.join(base, 'public/assets/hubspot-logo.png'));
const hubspotLogoSvg = fs.readFileSync(path.join(base, 'public/assets/hubspot-logo.svg'));

(async () => {
  let browser;

  try {
    await build({
      stdin: { contents: `import React from 'react'; import {createRoot} from 'react-dom/client'; import SettingsPanel from '${base}/src/components/settings/SettingsPanel'; import {DetailPanelHeader} from '${base}/src/components/detail-panel/DetailPanelHeader'; import CrmExportButton from '${base}/src/components/integrations/CrmExportButton'; import {TooltipProvider} from '${base}/src/components/ui/tooltip'; const root=createRoot(document.getElementById('root')); root.render(<SettingsPanel/>); window.showLead=()=>root.render(<TooltipProvider><DetailPanelHeader restaurant={{id:'11111111-1111-4111-8111-111111111111',restaurant_name:'Test Restaurant',city:'Austin',state:'TX',operational_status:'opening_soon',opening_estimate_json:{lead_status:'active'},estimated_opening_start:'2026-12-01',pipeline_stage:'new'}} isSaved={false} isSavePending={false} onToggleSaved={()=>{}} isHydrating={false} hydrationError={null} extraAction={<CrmExportButton leadId='11111111-1111-4111-8111-111111111111' inline/>}/></TooltipProvider>);`, loader: 'tsx', resolveDir: base },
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
    let featureEnabled = true;
    let salesforce = { connected: true, requiresReconnect: false };
    let hubspot = { connected: false, requiresReconnect: false };
    let activeCrm = 'salesforce';
    let disconnects = 0;

    const crmStatus = () => {
      const sfOn = activeCrm === 'salesforce' && salesforce.connected && !salesforce.requiresReconnect;
      const hsOn = activeCrm === 'hubspot' && hubspot.connected && !hubspot.requiresReconnect;

      // BE #802 slim status + extras the FE adapter also returns.
      return {
        salesforce: {
          connected: salesforce.connected,
          enabled: sfOn,
          canManage: true,
          requiresReconnect: salesforce.requiresReconnect,
          connection: salesforce.connected ? { orgId: '00D000000000001AAA' } : null,
        },
        hubspot: {
          connected: hubspot.connected,
          enabled: hsOn,
          canManage: true,
          requiresReconnect: hubspot.requiresReconnect,
          connection: hubspot.connected ? { portalId: '12345678' } : null,
        },
        // Keep the selected CRM even when it needs connect/reconnect so Export
        // can show that logo instead of collapsing to a neutral state.
        active: activeCrm ?? 'none',
        featureEnabled,
        teamAvailable: true,
        canManage: true,
      };
    };

    const salesforceRow = () => page.locator('#integrations li').filter({ hasText: 'Salesforce' });
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());

      if (url.origin !== 'http://localhost:3339') return route.abort();

      if (url.pathname === '/settings') return route.fulfill({ contentType: 'text/html', body: '<link rel="stylesheet" href="/styles.css"><script>window.process={env:{NODE_ENV:"development"}}</script><main class="min-h-screen bg-slate-50 px-4 py-10"><div id="root" class="mx-auto max-w-2xl"></div></main><script src="/bundle.js"></script>' });

      if (url.pathname === '/styles.css') return route.fulfill({ contentType: 'text/css', body: fs.readFileSync(path.join(temporary, 'styles.css')) });

      if (url.pathname === '/bundle.js') return route.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(path.join(temporary, 'bundle.js')) });

      if (url.pathname === '/assets/hubspot-logo.png') return route.fulfill({ contentType: 'image/png', body: hubspotLogo });

      if (url.pathname === '/assets/hubspot-logo.svg' || url.pathname === '/assets/hubspot-logo-orange.svg') return route.fulfill({ contentType: 'image/svg+xml', body: hubspotLogoSvg });

      if (url.pathname === '/api/integrations/crm') return route.fulfill({ json: crmStatus() });

      if (url.pathname === '/api/integrations/crm/active') {
        assert.equal(route.request().headers().authorization, 'Bearer mock-test-jwt');
        const body = JSON.parse(route.request().postData() || '{}');
        assert.equal(Object.prototype.hasOwnProperty.call(body, 'provider'), false);
        assert.ok(['salesforce', 'hubspot', 'none'].includes(body.active));
        activeCrm = body.active === 'none' || body.active == null ? null : body.active;

        return route.fulfill({ json: crmStatus() });
      }

      if (url.pathname === '/api/integrations/salesforce/disconnect' || url.pathname === '/api/integrations/hubspot/disconnect') {
        assert.equal(route.request().headers().authorization, 'Bearer mock-test-jwt');

        if (url.pathname.includes('hubspot')) {
          hubspot.connected = false;

          if (activeCrm === 'hubspot') activeCrm = null;
        } else {
          salesforce.connected = false;

          if (activeCrm === 'salesforce') activeCrm = null;
        }

        disconnects++;

        return route.fulfill({ json: { disconnected: true } });
      }

      if (url.pathname.endsWith('/connect')) return route.fulfill({ json: { authorizationUrl: 'http://localhost:3339/oauth-start' } });

      return route.fulfill({ status: 200, body: 'Mock OAuth destination' });
    });
    await page.goto('http://localhost:3339/settings');
    await page.getByRole('status', { name: 'Salesforce Connected' }).waitFor();
    await page.getByRole('status', { name: 'HubSpot Not connected' }).waitFor();
    assert.equal(await page.locator('#integrations svg').count(), 1);
    assert.equal(await page.locator('#integrations img[src="/assets/hubspot-logo.png"]').count(), 1);
    assert.equal(await page.getByRole('switch', { name: 'Enable Salesforce' }).getAttribute('aria-checked'), 'true');
    assert.equal(await page.getByRole('switch', { name: 'Enable HubSpot' }).isDisabled(), true);
    assert.equal(await page.locator('a[href="/settings/integrations"]').count(), 0);
    assert.equal(await page.getByRole('heading', { name: 'Account', exact: true }).count(), 1);
    console.log('PASS Settings shows Salesforce + HubSpot with mutual Enable toggles');

    if (process.env.SETTINGS_SCREENSHOT_DIR) {
      fs.mkdirSync(process.env.SETTINGS_SCREENSHOT_DIR, { recursive: true });
      await page.screenshot({ path: path.join(process.env.SETTINGS_SCREENSHOT_DIR, 'settings-desktop.png'), fullPage: true });
    }

    await page.setViewportSize({ width: 375, height: 812 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);

    if (process.env.SETTINGS_SCREENSHOT_DIR) await page.screenshot({ path: path.join(process.env.SETTINGS_SCREENSHOT_DIR, 'settings-mobile.png'), fullPage: true });
    console.log('PASS mobile settings fit without horizontal overflow');
    await page.setViewportSize({ width: 1100, height: 950 });
    hubspot.connected = true;
    await page.reload();
    await page.getByRole('status', { name: 'HubSpot Connected' }).waitFor();
    const enableHubSpot = page.getByRole('switch', { name: 'Enable HubSpot' });
    assert.equal(await enableHubSpot.isDisabled(), false);
    await enableHubSpot.click();
    await page.getByText('HubSpot is now the active CRM for export.', { exact: true }).waitFor();
    assert.equal(await enableHubSpot.getAttribute('aria-checked'), 'true');
    assert.equal(await page.getByRole('switch', { name: 'Enable Salesforce' }).getAttribute('aria-checked'), 'false');
    console.log('PASS enabling HubSpot disables Salesforce');

    if (process.env.SETTINGS_SCREENSHOT_DIR) await page.screenshot({ path: path.join(process.env.SETTINGS_SCREENSHOT_DIR, 'settings-hubspot-enabled.png'), fullPage: true });
    await page.evaluate(() => window.showLead());
    const hubspotExport = page.getByRole('button', { name: 'Export to HubSpot', exact: true });
    await hubspotExport.waitFor();
    assert.equal(await page.locator('img[src="/assets/hubspot-logo.png"]').count() >= 1, true);

    if (process.env.SETTINGS_SCREENSHOT_DIR) await page.screenshot({ path: path.join(process.env.SETTINGS_SCREENSHOT_DIR, 'export-hubspot.png') });
    console.log('PASS lead export uses the HubSpot logo while HubSpot is active');
    await page.goto('http://localhost:3339/settings');
    await page.getByRole('status', { name: 'HubSpot Connected' }).waitFor();
    const hubspotEnable = page.getByRole('switch', { name: 'Enable HubSpot' });
    await hubspotEnable.waitFor();
    assert.equal(await hubspotEnable.isDisabled(), false);
    assert.equal(await hubspotEnable.getAttribute('aria-checked'), 'true');
    await hubspotEnable.click();
    await page.getByText('HubSpot export disabled.', { exact: true }).waitFor();
    assert.equal(await hubspotEnable.getAttribute('aria-checked'), 'false');
    assert.equal(await page.getByRole('switch', { name: 'Enable Salesforce' }).getAttribute('aria-checked'), 'false');
    await page.evaluate(() => window.showLead());
    const unavailable = page.getByLabel('Export unavailable', { exact: true });
    await unavailable.waitFor();
    assert.equal(await page.getByRole('button', { name: 'Export', exact: true }).isDisabled(), true);
    await unavailable.hover();
    await page.getByRole('tooltip').filter({ hasText: 'Enable a CRM in Settings before exporting leads.' }).waitFor();

    if (process.env.SETTINGS_SCREENSHOT_DIR) await page.screenshot({ path: path.join(process.env.SETTINGS_SCREENSHOT_DIR, 'export-neither.png') });
    console.log('PASS neither-active export is disabled in a neutral state');
    activeCrm = 'salesforce';
    await page.goto('http://localhost:3339/settings');
    await page.getByRole('status', { name: 'Salesforce Connected' }).waitFor();
    await salesforceRow().getByRole('button', { name: 'Disconnect', exact: true }).click();
    await salesforceRow().getByRole('button', { name: 'Connect', exact: true }).waitFor();
    assert.equal(disconnects, 1);
    assert.equal(await page.getByRole('status', { name: 'Salesforce Connected' }).count(), 0);
    console.log('PASS disconnect updates inline status and exposes Connect');
    await page.goto('http://localhost:3339/settings?salesforce=connected');
    await page.getByRole('status', { name: 'Salesforce Not connected' }).waitFor();
    await page.getByText('Salesforce returned successfully, but the connection could not be verified. Check the connection status before trying again.').waitFor();
    assert.equal(await page.getByText('Salesforce connection saved.', { exact: true }).count(), 0);
    salesforce.connected = true;
    activeCrm = 'salesforce';
    await page.getByRole('button', { name: 'Check connection', exact: true }).click();
    await page.getByRole('status', { name: 'Salesforce Connected' }).waitFor();
    await page.getByText('Salesforce connection saved.', { exact: true }).waitFor();
    console.log('PASS OAuth success notice waits for verified status and retry recovers');
    salesforce.connected = true; salesforce.requiresReconnect = true;
    await page.reload();
    await salesforceRow().getByRole('button', { name: 'Reconnect', exact: true }).waitFor();
    assert.equal(await page.getByRole('status', { name: 'Salesforce Connected' }).count(), 0);
    await salesforceRow().getByRole('button', { name: 'Reconnect', exact: true }).click();
    await page.waitForURL('http://localhost:3339/oauth-start');
    console.log('PASS expired connection offers working inline reconnect');
    featureEnabled = false;
    await page.goto('http://localhost:3339/settings');
    await page.getByRole('heading', { name: 'Account', exact: true }).waitFor();
    assert.equal(await page.locator('#integrations').count(), 0);
    featureEnabled = true; salesforce.connected = true; salesforce.requiresReconnect = false; hubspot.connected = false; activeCrm = 'salesforce';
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

    salesforce.connected = false;
    activeCrm = 'salesforce';
    await page.goto('http://localhost:3339/settings');
    await page.evaluate(() => window.showLead());
    const sfUnavailable = page.getByLabel('Export to Salesforce unavailable', { exact: true });
    await sfUnavailable.waitFor();
    assert.equal(await page.getByRole('button', { name: 'Export to Salesforce', exact: true }).isDisabled(), true);
    assert.equal(await page.getByText('Connect Salesforce before exporting leads.', { exact: true }).count(), 0);
    await sfUnavailable.hover();
    await page.getByRole('tooltip').filter({ hasText: 'Connect Salesforce before exporting leads.' }).waitFor();
    await page.mouse.move(0, 0);
    await page.keyboard.press('Escape');
    await sfUnavailable.focus();
    await page.getByRole('tooltip').filter({ hasText: 'Connect Salesforce before exporting leads.' }).waitFor();
    console.log('PASS disconnected Export stays disabled with guidance only on hover/focus');
    assert.deepEqual(errors, []);
    console.log('PASS Save and CRM Export share uniform height and row without overflow');
    console.log('PASS accounts without feature access have no integration section');
  } finally {
    await browser?.close();
    fs.rmSync(temporary, { recursive: true, force: true });
  }
})().catch(error => { console.error(error); process.exit(1); });

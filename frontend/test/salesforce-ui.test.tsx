import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SalesforceIntegrationView } from '../src/components/integrations/SalesforceIntegration';
import { SalesforceExportView } from '../src/components/integrations/SalesforceExportButton';
import { safeSalesforceRecordUrl, type SalesforceStatus } from '../src/lib/salesforce-api';

const connected: SalesforceStatus = { featureEnabled: true, pilotAdmin: true, connected: true, canManage: true, teamAvailable: true, requiresReconnect: false };
const noop = () => {};
function integration(status: SalesforceStatus, overrides = {}) {
  return renderToStaticMarkup(<SalesforceIntegrationView status={status} loading={false} busy={null} error="" onConnect={noop} onDisconnect={noop} onReload={noop} {...overrides} />);
}
function lead(status: SalesforceStatus, overrides = {}) {
  return renderToStaticMarkup(<SalesforceExportView status={status} loading={false} exporting={false} onExport={noop} onCheck={noop} {...overrides} />);
}
test('inline integration shows logo and connected pill; owner can connect and disconnect', () => {
  assert.match(integration({ ...connected, connected: false }), />Connect<\/button>/);
  assert.match(integration({ ...connected, connected: false }), /Salesforce Not connected/);
  const html = integration(connected);
  assert.match(html, /Salesforce Connected/);
  assert.match(html, /aria-label="Salesforce Connected"/);
  assert.match(html, />Connected<\/span>/);
  assert.match(html, /<svg/);
  assert.doesNotMatch(html, /href="\/settings\/integrations"/);
  assert.match(integration({ ...connected, requiresReconnect: true }), />Reconnect<\/button>/);
  assert.match(html, /Disconnect/);
});
test('team member cannot manage and no-team has setup link', () => {
  assert.doesNotMatch(integration({ ...connected, canManage: false }), /<button/);
  assert.match(integration({ ...connected, teamAvailable: false }), /href="\/settings\/team"/);
  assert.equal(lead({ ...connected, teamAvailable: false }), '');
});
test('connection loading, connecting and safe error states', () => {
  assert.match(integration(connected, { loading: true }), /Checking connection/);
  assert.match(integration({ ...connected, connected: false }, { busy: 'connect' }), /Connecting/);
  assert.match(integration(connected, { error: 'Unable to connect.' }), /role="alert"/);
});
test('export initial, loading and in-flight presentation', () => {
  assert.match(lead(connected), /aria-label="Export to Salesforce"/);
  assert.match(lead(connected), / Export<\/button>/);
  assert.match(lead(connected, { loading: true }), /disabled=""[^>]*>Checking Salesforce/);
  assert.match(lead(connected, { exporting: true }), /Exporting/);
  assert.match(lead(connected, { exporting: true }), /disabled=""/);
});
test('prechecked eligibility shows a disabled action before lead status arrives', () => {
  const html = renderToStaticMarkup(<SalesforceExportView status={null} eligible loading exporting={false} onExport={noop} onCheck={noop} inline />);
  assert.match(html, /aria-label="Checking Salesforce"/);
  assert.match(html, /disabled=""/);
  assert.match(html, /!w-5/);
  assert.match(html, / Export<\/button>/);
  assert.equal(renderToStaticMarkup(<SalesforceExportView status={null} loading exporting={false} onExport={noop} onCheck={noop} />), '');
  assert.equal(lead({ ...connected, featureEnabled: false }, { eligible: true }), '');
});
test('success and persisted already-exported result show safe record link', () => {
  for (const alreadyExported of [false, true]) {
    const html = lead({ ...connected, export: { status: 'exported', alreadyExported, recordId: '00Q000000000001AAA', recordUrl: 'https://example.my.salesforce.com/00Q000000000001AAA' } });
    assert.match(html, /Exported to Salesforce/);
    assert.match(html, /View in Salesforce/);
    assert.doesNotMatch(html, /<button/);
  }
});
test('ambiguous and concurrent export statuses disable creation and allow status readback', () => {
  for (const status of ['pending', 'uncertain'] as const) {
    const html = lead({ ...connected, export: { status } });
    assert.match(html, /needs verification/);
    assert.match(html, /Check Salesforce export status/);
    assert.doesNotMatch(html, />Export to Salesforce</);
  }
});
test('reconnect and error states remain actionable', () => {
  assert.match(lead({ ...connected, requiresReconnect: true }), /Export to Salesforce unavailable/);
  assert.doesNotMatch(lead({ ...connected, requiresReconnect: true }), /<p[^>]*>.*before exporting leads/);
  assert.doesNotMatch(lead(connected), /role="alert"|<p(?: |>)/);
  assert.match(lead(connected, { blocked: true }), /needs verification/);
});
test('record URLs never allow credentials, tokens, arbitrary domains or script schemes', () => {
  for (const value of ['javascript:alert(1)', 'https://evil.com/00Q000000000001AAA', 'https://salesforce.com.evil.com/00Q000000000001AAA', 'https://user:pass@org.salesforce.com/00Q000000000001AAA', 'https://org.salesforce.com/00Q000000000001AAA?token=secret']) assert.equal(safeSalesforceRecordUrl(value), undefined);
  assert.ok(safeSalesforceRecordUrl('https://org.my.salesforce.com/lightning/r/Lead/00Q000000000001AAA/view'));
});


test('ordinary accounts never see Salesforce controls even with a paid team profile', () => {
  const hidden = { ...connected, featureEnabled: false };
  assert.doesNotMatch(integration(hidden), /Salesforce|Connect|Disconnect/);
  assert.equal(lead(hidden), '');
});

test('legacy integrations URL preserves OAuth outcome and returns to inline settings', async () => {
  const { default: IntegrationsPage } = await import('../src/app/settings/integrations/page');
  for (const result of ['connected', 'invalid_state']) {
    assert.throws(() => IntegrationsPage({ searchParams: { salesforce: result } }), (error: unknown) => {
      return error instanceof Error && 'digest' in error && String(error.digest).includes(`/settings?salesforce=${result}#integrations`);
    });
  }
  assert.throws(() => IntegrationsPage({ searchParams: {} }), (error: unknown) => {
    return error instanceof Error && 'digest' in error && String(error.digest).includes('/settings#integrations');
  });
});

test('reserved tab opens only verified successful records and closes on failure', async () => {
  const { reserveSalesforceTab } = await import('../src/lib/salesforce-record-tab');
  for (const status of ['exported', 'pending', 'uncertain'] as const) {
    let destination = ''; let closed = false;
    const mock = { opener: {}, closed: false, document: {title:'',body:{textContent:''}}, location:{replace:(url:string)=>{destination=url;}}, close:()=>{closed=true;} };
    const tab = reserveSalesforceTab(() => mock as unknown as Window);
    assert.equal(mock.opener, null);
    tab.show({status,recordUrl:'https://example.my.salesforce.com/00Q000000000001AAA'});
    tab.close();
    assert.equal(Boolean(destination), status === 'exported');
    assert.equal(closed, status !== 'exported');
  }
  let closed = false;
  const tab = reserveSalesforceTab(() => ({closed:false,document:{body:{}},location:{replace:()=>{throw Error('unsafe navigation');}},close:()=>{closed=true;}} as unknown as Window));
  tab.show({status:'exported',recordUrl:'https://evil.com/00Q000000000001AAA'});
  tab.close();
  assert.ok(closed);
  for (const open of [() => null, () => { throw Error('blocked'); }]) {
    const blocked = reserveSalesforceTab(open);
    assert.doesNotThrow(() => { blocked.show({status:'exported'}); blocked.close(); });
  }
});

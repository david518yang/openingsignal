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
  return renderToStaticMarkup(<SalesforceExportView status={status} loading={false} exporting={false} error="" onExport={noop} onCheck={noop} {...overrides} />);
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
    assert.match(html, /Check export status/);
    assert.doesNotMatch(html, />Export to Salesforce</);
  }
});
test('reconnect and error states remain actionable', () => {
  assert.match(lead({ ...connected, requiresReconnect: true }), /Export to Salesforce unavailable/);
  assert.doesNotMatch(lead({ ...connected, requiresReconnect: true }), /<p[^>]*>.*before exporting leads/);
  assert.match(lead(connected, { error: 'Salesforce rejected this lead.' }), /role="alert"/);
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

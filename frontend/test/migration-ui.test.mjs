import assert from 'node:assert/strict';
import { test, mock } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
mock.module('next/navigation', { namedExports: { useRouter: () => ({ push() {}, replace() {} }) } });
mock.module('@/hooks/useTrackEvent', { namedExports: { useTrackOnMount() {} } });
mock.module('@/lib/supabase-client', { namedExports: { getSupabaseClient: () => null, GOOGLE_OAUTH_QUERY_PARAMS: { prompt: 'select_account' } } });
const { SignUpForm } = await import('../src/components/signup-form.tsx');
const { MigrationTransferForm } = await import('../src/components/migration-transfer-form.tsx');
test('migration offers Google and email with no demo CTA', () => {
  const html = renderToStaticMarkup(React.createElement(SignUpForm, { variant: 'migration' }));
  assert.match(html, /Continue with Google/);
  assert.match(html, /New email/);
  assert.match(html, /sign-in\?migrate=1/);
  assert.doesNotMatch(html, /Book a demo/);
});
test('linking has one email field and switches to confirmation without another email prompt', () => {
  const html = renderToStaticMarkup(React.createElement(MigrationTransferForm));
  assert.match(html, /Old email/);
  assert.match(html, /Send verification link/);
  assert.doesNotMatch(html, /Toast Tab|Book a demo/);
  const confirm = renderToStaticMarkup(React.createElement(MigrationTransferForm, { verificationToken: 'a'.repeat(64) }));
  assert.match(confirm, /Link account/);
  assert.doesNotMatch(confirm, /Old email/);
});

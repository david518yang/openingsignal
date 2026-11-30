import assert from 'node:assert/strict';
import { test, mock } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

mock.module('next/navigation', { namedExports: { useRouter: () => ({ push() {}, replace() {} }) } });

mock.module('@/hooks/useTrackEvent', { namedExports: { useTrackOnMount() {} } });

mock.module('@/lib/supabase-client', { namedExports: { getSupabaseClient: () => null, GOOGLE_OAUTH_QUERY_PARAMS: { prompt: 'select_account' } } });

const { SignUpForm } = await import('../src/components/signup-form.tsx');
const { MigrationTransferForm } = await import('../src/components/migration-transfer-form.tsx');
const { LoginForm } = await import('../src/components/login-form.tsx');

test('migration offers Google and email with no demo CTA', () => {
  const html = renderToStaticMarkup(React.createElement(SignUpForm, { variant: 'migration' }));
  assert.match(html, /Sign up with Google/);
  assert.match(html, /Create account/);
  assert.match(html, /New email/);
  assert.match(html, /sign-in\?migrate=1/);
  assert.doesNotMatch(html, /Book a demo/);
});

test('ordinary sign-in offers a demo and only migration offers a replacement login', () => {
  const html = renderToStaticMarkup(React.createElement(LoginForm));
  assert.match(html, /Book a demo/);
  assert.doesNotMatch(html, /Switching to a new email|Create a new login|href="\/migrate"/);
  const migration = renderToStaticMarkup(React.createElement(LoginForm, { migration: true }));
  assert.match(migration, /href="\/migrate"[^>]*>Create a new login/);
  assert.doesNotMatch(migration, /Book a demo/);
});

test('email verification opens an automatic switch with no second confirmation button', () => {
  const html = renderToStaticMarkup(React.createElement(MigrationTransferForm));
  assert.match(html, /Old email/);
  assert.match(html, /Send verification link/);
  assert.doesNotMatch(html, /Toast Tab|Book a demo/);
  const confirm = renderToStaticMarkup(React.createElement(MigrationTransferForm, { verificationToken: 'a'.repeat(64) }));
  assert.match(confirm, /Switching your account/);
  assert.doesNotMatch(confirm, /<button|Link account/);
  assert.doesNotMatch(confirm, /Old email/);
  const signin = renderToStaticMarkup(React.createElement(LoginForm, { migration: true, migrationConfirmation: true }));
  assert.match(signin, /Sign in with your new email/);
  assert.doesNotMatch(signin, /Book a demo|Create a new login/);
});

test('a remembered old account skips email entry and shows the switch while sending', () => {
  const html = renderToStaticMarkup(React.createElement(MigrationTransferForm, {
    sourceEmail: 'old@example.com', destinationEmail: 'new@example.com',
  }));

  assert.match(html, /Sending confirmation/);
  assert.match(html, /old@example.com.*→.*new@example.com/);
  assert.doesNotMatch(html, /<input|Send verification link|Confirmation email sent/);
});

test('missing old-account context shows which login is active and requests old-account sign-in', () => {
  const html = renderToStaticMarkup(React.createElement(LoginForm, {
    migration: true, migrationSource: true, currentEmail: 'new@example.com',
  }));

  assert.match(html, /Sign in with your old email/);
  assert.match(html, /Signed in as new@example.com/);
  assert.match(html, /Sign in with Google/);
  assert.doesNotMatch(html, /Link your old account|Send verification link|Book a demo|Create a new login/);
});

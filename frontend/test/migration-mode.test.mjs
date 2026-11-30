import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveMigrationMode } from '../src/lib/migration-routing.ts';

const paid = { tier: 'pro', subscription_status: 'active' };
const free = { tier: 'free', subscription_status: 'inactive' };
const source = { userId: 'old', email: 'old@example.com', expiresAt: Date.now() + 60000 };

test('a new login without saved old context recovers through sign-in, never the manual email form', () => {
  assert.equal(resolveMigrationMode('new', free, null, null), 'recover');
  assert.equal(resolveMigrationMode('new', free, source, null), 'transfer');
  assert.equal(resolveMigrationMode('old', paid, null, null), 'switch');
  assert.equal(resolveMigrationMode('old', paid, source, null), 'switch');
});

test('verification takes priority; admin accounts remain blocked before signup', () => {
  assert.equal(resolveMigrationMode('new', free, null, 'a'.repeat(64)), 'transfer');
  assert.equal(resolveMigrationMode('old', { tier: 'admin' }, null, null), 'blocked');
  assert.equal(resolveMigrationMode('old', { ...paid, is_internal: true }, null, null), 'blocked');
});

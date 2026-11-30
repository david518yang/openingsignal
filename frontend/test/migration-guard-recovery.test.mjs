import assert from 'node:assert/strict';
import { test, mock } from 'node:test';

mock.module('server-only', { defaultExport: {} });

const { rejectMintedOAuthUser } = await import('../src/lib/oauth-guard-server.ts');

test('a valid migration login survives a new tab without an unlock, while unrelated signup stays gated', async () => {
  let profile = { tier: 'free', subscription_status: 'inactive', utm_source: 'migration' };
  const deleted = [];

  const admin = {
    from: table => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: profile }) }) }),
      delete: () => ({ eq: async () => { deleted.push(table);

 return {}; } }),
    }),
    auth: { admin: { deleteUser: async () => { deleted.push('auth.users');

 return {}; } } },
  };

  const user = { id: 'new-migration-user', created_at: new Date().toISOString(), app_metadata: { provider: 'google' }, identities: [{ provider: 'google' }] };
  assert.deepEqual(await rejectMintedOAuthUser({ user, admin }), { blocked: false });
  assert.deepEqual(deleted, []);
  profile = { tier: 'free', subscription_status: 'inactive', utm_source: null };
  assert.equal((await rejectMintedOAuthUser({ user, admin })).blocked, true);
  assert.ok(deleted.includes('auth.users'));
});

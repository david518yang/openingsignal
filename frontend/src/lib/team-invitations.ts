import { randomBytes } from 'node:crypto';
import { createServiceRoleClient } from '@/lib/supabase-server';

// Call only after verifying ownership. Never return these tokens to members.
export async function getTeamInviteToken(teamId: string, rotate = false): Promise<string> {
  const db = createServiceRoleClient();
  if (!rotate) {
    const existing = await db.from('team_join_tokens').select('token').eq('team_id', teamId).maybeSingle();
    if (existing.error) throw new Error('Team invitation unavailable');
    if (existing.data) return existing.data.token;
  }
  const token = randomBytes(32).toString('hex');
  const saved = await db.from('team_join_tokens').upsert({ team_id: teamId, token }, { onConflict: 'team_id', ignoreDuplicates: !rotate });
  if (saved.error) throw new Error('Team invitation unavailable');
  const result = await db.from('team_join_tokens').select('token').eq('team_id', teamId).single();
  if (result.error || !result.data) throw new Error('Team invitation unavailable');
  return result.data.token;
}

export function validTeamInviteToken(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{64}$/.test(value);
}

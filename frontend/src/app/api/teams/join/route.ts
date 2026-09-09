import { NextRequest, NextResponse } from 'next/server';
import { createServerClient, createServiceRoleClient } from '@/lib/supabase-server';
import { validTeamInviteToken } from '@/lib/team-invitations';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const token = req.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { data: { user }, error } = await createServerClient(token).auth.getUser(token);
    if (error || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await req.json().catch(() => ({}));
    // Retain the existing UI body key; its value is now an invitation, never a team UUID.
    if (!validTeamInviteToken(body.teamId)) return NextResponse.json({ error: 'This invite link is invalid or has expired.' }, { status: 404 });
    const result = await createServiceRoleClient().rpc('join_team_with_token', { p_user_id: user.id, p_email: user.email ?? null, p_token: body.teamId });
    if (result.error) throw new Error('Join failed');
    const errors: Record<string, string> = { invalid_invite: 'This invite link is invalid or has expired.', already_in_team: 'You already belong to or own a team.', team_full: 'No seats available - contact your team admin.' };
    if (result.data?.error) return NextResponse.json({ error: errors[result.data.error] ?? 'Unable to join team.' }, { status: result.data.error === 'invalid_invite' ? 404 : 409 });
    return NextResponse.json({ success: true, team: result.data });
  } catch {
    return NextResponse.json({ error: 'Failed to join team' }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  try {
    const token = req.nextUrl.searchParams.get('id');
    if (!validTeamInviteToken(token)) return NextResponse.json({ error: 'Invalid invitation' }, { status: 404 });
    const db = createServiceRoleClient();
    const invitation = await db.from('team_join_tokens').select('team_id').eq('token', token).maybeSingle();
    if (invitation.error) throw new Error('Lookup failed');
    if (!invitation.data) return NextResponse.json({ error: 'Invalid invitation' }, { status: 404 });
    const { data: team, error } = await db.from('teams').select('id,name,seat_count,owner_uses_seat,owner_id').eq('id', invitation.data.team_id).single();
    if (error || !team) throw new Error('Lookup failed');
    const members = await db.from('profiles').select('user_id', { count: 'exact', head: true }).eq('team_id', team.id).neq('user_id', team.owner_id);
    if (members.error) throw new Error('Lookup failed');
    const seatsAvailable = Math.max(0, team.seat_count - (members.count ?? 0) - (team.owner_uses_seat ? 1 : 0));
    return NextResponse.json({ team: { id: team.id, name: team.name, seatCount: team.seat_count, seatsAvailable, isFull: seatsAvailable === 0 } }, { headers: { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });
  } catch {
    return NextResponse.json({ error: 'Failed to get team info' }, { status: 500 });
  }
}

import { getTeamInviteToken } from "@/lib/team-invitations";
import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type TeamMember = {
  user_id: string;
  email: string | null;
  created_at: string;
};

/**
 * GET - Get current user's team (as owner or member)
 * Returns: team info, member count, seats available, invite link
 */
export async function GET(req: NextRequest) {
  try {
    // Get auth token from Authorization header
    const authHeader = req.headers.get("authorization");
    if (!authHeader) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const token = authHeader.replace("Bearer ", "");
    const supabase = createServerClient(token);

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = user.id;

    // Get user's profile to find their team_id
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("team_id, tier")
      .eq("user_id", userId)
      .single();

    if (profileError || !profile) {
      return NextResponse.json({ team: null });
    }

    // Check if user owns a team
    const { data: ownedTeam } = await supabase
      .from("teams")
      .select("*")
      .eq("owner_id", userId)
      .single();

    // Get team - either owned or member of
    const teamId = ownedTeam?.id || profile.team_id;

    if (!teamId) {
      return NextResponse.json({ team: null });
    }

    // Get team details
    const { data: team, error: teamError } = await supabase
      .from("teams")
      .select("*")
      .eq("id", teamId)
      .single();

    if (teamError || !team) {
      return NextResponse.json({ team: null });
    }

    // Count team members (excluding owner unless owner_uses_seat)
    const { count: memberCount } = await supabase
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .eq("team_id", team.id)
      .neq("user_id", team.owner_id);

    const membersCount = memberCount || 0;
    const seatsUsed = membersCount + (team.owner_uses_seat ? 1 : 0);
    const seatsAvailable = team.seat_count - seatsUsed;

    // Get member list if user is owner
    let members: TeamMember[] = [];
    const isOwner = team.owner_id === userId;

    if (isOwner) {
      const { data: memberProfiles } = await supabase
        .from("profiles")
        .select("user_id, email, created_at")
        .eq("team_id", team.id);

      members = memberProfiles || [];
    }

    // Build invite URL using team ID
    const origin = process.env.NEXT_PUBLIC_APP_URL || req.headers.get("origin") || req.nextUrl.origin;
    const inviteUrl = isOwner ? `${origin}/team/join/${await getTeamInviteToken(team.id)}` : undefined;

    return NextResponse.json({
      team: {
        id: team.id,
        name: team.name,
        isOwner,
        seatCount: team.seat_count,
        seatsUsed,
        seatsAvailable,
        ownerUsesSeat: team.owner_uses_seat,
        inviteUrl: isOwner ? inviteUrl : undefined,
        members: isOwner ? members : undefined,
        stripeSubscriptionId: isOwner ? team.stripe_subscription_id : undefined,
      },
    });
  } catch (error) {
    console.error("Get team error:", error);
    return NextResponse.json(
      { error: "Failed to get team info" },
      { status: 500 }
    );
  }
}

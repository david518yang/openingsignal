import { NextRequest, NextResponse } from "next/server";
import { createServerClient, createServiceRoleClient } from "@/lib/supabase-server";
import { countSeatsUsed } from "@/lib/team-seats";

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

    const TEAM_SELECT =
      "id, name, owner_id, seat_count, stripe_subscription_id";

    // Profile (for team_id) and owned team both key only on userId
    const [{ data: profile, error: profileError }, { data: ownedTeam }] = await Promise.all([
      supabase.from("profiles").select("team_id, tier").eq("user_id", userId).single(),
      supabase.from("teams").select(TEAM_SELECT).eq("owner_id", userId).single(),
    ]);

    if (profileError || !profile) {
      return NextResponse.json({ team: null });
    }

    // Get team - either owned or member of (owned row is already loaded)
    let team = ownedTeam;

    if (!team) {
      if (!profile.team_id) {
        return NextResponse.json({ team: null });
      }

      const { data: memberTeam, error: teamError } = await supabase
        .from("teams")
        .select(TEAM_SELECT)
        .eq("id", profile.team_id)
        .single();

      if (teamError || !memberTeam) {
        return NextResponse.json({ team: null });
      }

      team = memberTeam;
    }

    const isOwner = team.owner_id === userId;

    // Row security shows the caller only their own profile. The caller owns or
    // belongs to this team, so the server may count it, and list it for the owner.
    const serviceClient = createServiceRoleClient();
    const seatsUsed = await countSeatsUsed(serviceClient, team);
    let members: TeamMember[] = [];

    if (isOwner) {
      const { data: memberProfiles, error: membersError } = await serviceClient
        .from("profiles")
        .select("user_id, email, created_at")
        .eq("team_id", team.id);

      if (membersError) throw membersError;

      members = memberProfiles || [];
    }

    const seatsAvailable = team.seat_count - seatsUsed;

    // Build invite URL using team ID
    const origin = process.env.NEXT_PUBLIC_APP_URL || req.headers.get("origin") || req.nextUrl.origin;
    const inviteUrl = `${origin}/team/join/${team.id}`;

    return NextResponse.json({
      team: {
        id: team.id,
        name: team.name,
        isOwner,
        seatCount: team.seat_count,
        seatsUsed,
        seatsAvailable,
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

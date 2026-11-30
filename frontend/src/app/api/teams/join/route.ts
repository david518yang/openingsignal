import { NextRequest, NextResponse } from "next/server";
import { createServerClient, createServiceRoleClient } from "@/lib/supabase-server";
import { hasDirectCurrentPlanAccess } from "@/lib/plan-access";

export const runtime = "nodejs";

/**
 * POST - Join team via team ID
 * Body: { teamId: string }
 */
export async function POST(req: NextRequest) {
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
    const body = await req.json();
    const teamId = body.teamId;

    if (!teamId) {
      return NextResponse.json(
        { error: "Team ID is required" },
        { status: 400 }
      );
    }

    // Check if user already has a team or is a team owner
    const { data: profile } = await supabase
      .from("profiles")
      .select("team_id, tier, subscription_status, subscription_cancel_at")
      .eq("user_id", userId)
      .single();

    if (profile?.team_id) {
      return NextResponse.json(
        { error: "You are already a member of a team" },
        { status: 400 }
      );
    }

    if (hasDirectCurrentPlanAccess(profile)) {
      return NextResponse.json(
        { error: "You already have your own plan" },
        { status: 400 }
      );
    }

    // The joiner is not a member yet, so RLS hides the team; team_id is a
    // billing column only the service role can set.
    const serviceClient = createServiceRoleClient();

    // Check if user owns a team
    const { data: ownedTeam } = await supabase
      .from("teams")
      .select("id")
      .eq("owner_id", userId)
      .single();

    if (ownedTeam) {
      return NextResponse.json(
        { error: "You cannot join a team as you own one" },
        { status: 400 }
      );
    }

    // Find team by ID
    const { data: team, error: teamError } = await serviceClient
      .from("teams")
      .select("*")
      .eq("id", teamId)
      .single();

    if (teamError || !team) {
      return NextResponse.json(
        { error: "Team not found" },
        { status: 404 }
      );
    }

    // Count current members (excluding owner unless owner_uses_seat)
    const { count: memberCount } = await serviceClient
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .eq("team_id", team.id)
      .neq("user_id", team.owner_id);

    const membersCount = memberCount || 0;
    const seatsUsed = membersCount + (team.owner_uses_seat ? 1 : 0);
    const seatsAvailable = team.seat_count - seatsUsed;

    if (seatsAvailable <= 0) {
      return NextResponse.json(
        { error: "No seats available - contact your team admin" },
        { status: 400 }
      );
    }

    // Join the team - update or insert profile
    const { data: existingProfile } = await supabase
      .from("profiles")
      .select("user_id")
      .eq("user_id", userId)
      .single();

    if (existingProfile) {
      const { error: updateError } = await serviceClient
        .from("profiles")
        .update({ team_id: team.id })
        .eq("user_id", userId);

      if (updateError) {
        console.error("Error joining team:", updateError);

        return NextResponse.json(
          { error: "Failed to join team" },
          { status: 500 }
        );
      }
    } else {
      const { error: insertError } = await serviceClient
        .from("profiles")
        .insert({
          user_id: userId,
          email: user.email,
          team_id: team.id,
        });

      if (insertError) {
        console.error("Error creating profile and joining team:", insertError);

        return NextResponse.json(
          { error: "Failed to join team" },
          { status: 500 }
        );
      }
    }

    console.log(`User ${userId} joined team ${team.id}`);

    return NextResponse.json({
      success: true,
      team: {
        id: team.id,
        name: team.name,
      },
    });
  } catch (error) {
    console.error("Join team error:", error);

    return NextResponse.json(
      { error: "Failed to join team" },
      { status: 500 }
    );
  }
}

/**
 * GET - Get team info by team ID (for join page preview)
 * Query: ?id=xxx
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const teamId = searchParams.get("id");

    if (!teamId) {
      return NextResponse.json(
        { error: "Team ID is required" },
        { status: 400 }
      );
    }

    // Use service-role for the join-flow lookup: the requester isn't a team
    // member yet, so RLS on `teams` would otherwise hide the row. We only
    // expose non-sensitive fields needed to render the join screen.
    const supabase = createServiceRoleClient();

    // Find team by ID
    const { data: team, error: teamError } = await supabase
      .from("teams")
      .select("id, name, seat_count, owner_uses_seat")
      .eq("id", teamId)
      .single();

    if (teamError || !team) {
      return NextResponse.json(
        { error: "Team not found" },
        { status: 404 }
      );
    }

    // Count current members
    const { count: memberCount } = await supabase
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .eq("team_id", team.id);

    // Subtract 1 if owner is counted (owner's profile has team_id set)
    const { data: ownerProfile } = await supabase
      .from("profiles")
      .select("team_id")
      .eq("team_id", team.id)
      .limit(1);

    // Count members excluding owner
    const { count: membersExcludingOwner } = await supabase
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .eq("team_id", team.id);

    // Get team owner to exclude from member count
    const { data: teamWithOwner } = await supabase
      .from("teams")
      .select("owner_id")
      .eq("id", team.id)
      .single();

    const { count: nonOwnerMembers } = await supabase
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .eq("team_id", team.id)
      .neq("user_id", teamWithOwner?.owner_id || "");

    const membersCount = nonOwnerMembers || 0;
    const seatsUsed = membersCount + (team.owner_uses_seat ? 1 : 0);
    const seatsAvailable = team.seat_count - seatsUsed;

    return NextResponse.json({
      team: {
        id: team.id,
        name: team.name,
        seatCount: team.seat_count,
        seatsAvailable,
        isFull: seatsAvailable <= 0,
      },
    });
  } catch (error) {
    console.error("Get team by invite code error:", error);

    return NextResponse.json(
      { error: "Failed to get team info" },
      { status: 500 }
    );
  }
}

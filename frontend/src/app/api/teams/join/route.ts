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

    // Check profile, owned team, and target team in parallel (all independent).
    const serviceClient = createServiceRoleClient();

    const [{ data: profile }, { data: ownedTeam }, { data: team, error: teamError }] =
      await Promise.all([
        supabase
          .from("profiles")
          .select("user_id, team_id, tier, subscription_status, subscription_cancel_at")
          .eq("user_id", userId)
          .maybeSingle(),
        supabase
          .from("teams")
          .select("id")
          .eq("owner_id", userId)
          .maybeSingle(),
        serviceClient
          .from("teams")
          .select("id, name, owner_id, seat_count, owner_uses_seat")
          .eq("id", teamId)
          .single(),
      ]);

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

    if (ownedTeam) {
      return NextResponse.json(
        { error: "You cannot join a team as you own one" },
        { status: 400 }
      );
    }

    if (teamError || !team) {
      return NextResponse.json(
        { error: "Team not found" },
        { status: 404 }
      );
    }

    // Count current members (excluding owner unless owner_uses_seat)
    const { count: memberCount } = await serviceClient
      .from("profiles")
      .select("user_id", { count: "exact", head: true })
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

    // Join the team - reuse the profile fetched above instead of re-querying.
    if (profile) {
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

    // Find team by ID (including owner_id so we don't re-query teams)
    const { data: team, error: teamError } = await supabase
      .from("teams")
      .select("id, name, owner_id, seat_count, owner_uses_seat")
      .eq("id", teamId)
      .single();

    if (teamError || !team) {
      return NextResponse.json(
        { error: "Team not found" },
        { status: 404 }
      );
    }

    const { count: nonOwnerMembers } = await supabase
      .from("profiles")
      .select("user_id", { count: "exact", head: true })
      .eq("team_id", team.id)
      .neq("user_id", team.owner_id || "");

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

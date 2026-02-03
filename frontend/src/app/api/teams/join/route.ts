import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getSupabaseServer } from "@/lib/supabase-server";

export const runtime = "nodejs";

/**
 * POST - Join team via invite code
 * Body: { inviteCode: string }
 */
export async function POST(req: NextRequest) {
  try {
    // Get auth token from Authorization header
    const authHeader = req.headers.get("authorization");
    if (!authHeader) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Verify the token with Supabase
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabasePublishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!supabaseUrl || !supabasePublishableKey) {
      return NextResponse.json(
        { error: "Supabase env not configured" },
        { status: 500 }
      );
    }

    const supabaseAuth = createClient(supabaseUrl, supabasePublishableKey);
    const token = authHeader.replace("Bearer ", "");

    const {
      data: { user },
      error: authError,
    } = await supabaseAuth.auth.getUser(token);

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = user.id;
    const body = await req.json();
    const inviteCode = body.inviteCode;

    if (!inviteCode) {
      return NextResponse.json(
        { error: "Invite code is required" },
        { status: 400 }
      );
    }

    const supabaseServer = getSupabaseServer();

    // Check if user already has a team or is a team owner
    const { data: profile } = await supabaseServer
      .from("profiles")
      .select("team_id, tier")
      .eq("user_id", userId)
      .single();

    if (profile?.team_id) {
      return NextResponse.json(
        { error: "You are already a member of a team" },
        { status: 400 }
      );
    }

    // Check if user owns a team
    const { data: ownedTeam } = await supabaseServer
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

    // Find team by invite code
    const { data: team, error: teamError } = await supabaseServer
      .from("teams")
      .select("*")
      .eq("invite_code", inviteCode)
      .single();

    if (teamError || !team) {
      return NextResponse.json(
        { error: "Invalid invite code" },
        { status: 404 }
      );
    }

    // Count current members (excluding owner unless owner_uses_seat)
    const { count: memberCount } = await supabaseServer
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
    const { data: existingProfile } = await supabaseServer
      .from("profiles")
      .select("user_id")
      .eq("user_id", userId)
      .single();

    if (existingProfile) {
      const { error: updateError } = await supabaseServer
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
      const { error: insertError } = await supabaseServer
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
 * GET - Get team info by invite code (for join page preview)
 * Query: ?code=xxx
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const inviteCode = searchParams.get("code");

    if (!inviteCode) {
      return NextResponse.json(
        { error: "Invite code is required" },
        { status: 400 }
      );
    }

    const supabaseServer = getSupabaseServer();

    // Find team by invite code
    const { data: team, error: teamError } = await supabaseServer
      .from("teams")
      .select("id, name, seat_count, owner_uses_seat")
      .eq("invite_code", inviteCode)
      .single();

    if (teamError || !team) {
      return NextResponse.json(
        { error: "Invalid invite code" },
        { status: 404 }
      );
    }

    // Count current members
    const { count: memberCount } = await supabaseServer
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .eq("team_id", team.id);

    // Subtract 1 if owner is counted (owner's profile has team_id set)
    const { data: ownerProfile } = await supabaseServer
      .from("profiles")
      .select("team_id")
      .eq("team_id", team.id)
      .limit(1);

    // Count members excluding owner
    const { count: membersExcludingOwner } = await supabaseServer
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .eq("team_id", team.id);

    // Get team owner to exclude from member count
    const { data: teamWithOwner } = await supabaseServer
      .from("teams")
      .select("owner_id")
      .eq("id", team.id)
      .single();

    const { count: nonOwnerMembers } = await supabaseServer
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

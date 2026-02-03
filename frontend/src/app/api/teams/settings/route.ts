import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getSupabaseServer } from "@/lib/supabase-server";

export const runtime = "nodejs";

/**
 * PATCH - Update team settings (owner only)
 * Body: { name?: string, ownerUsesSeat?: boolean }
 */
export async function PATCH(req: NextRequest) {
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
    const { name, ownerUsesSeat } = body;

    const supabaseServer = getSupabaseServer();

    // Find team owned by user
    const { data: team, error: teamError } = await supabaseServer
      .from("teams")
      .select("*")
      .eq("owner_id", userId)
      .single();

    if (teamError || !team) {
      return NextResponse.json(
        { error: "You do not own a team" },
        { status: 403 }
      );
    }

    // Build update object
    const updates: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };

    if (name !== undefined) {
      if (typeof name !== "string" || name.trim().length === 0) {
        return NextResponse.json(
          { error: "Team name cannot be empty" },
          { status: 400 }
        );
      }
      updates.name = name.trim();
    }

    if (ownerUsesSeat !== undefined) {
      // If turning on ownerUsesSeat, validate it won't exceed seat limit
      if (ownerUsesSeat && !team.owner_uses_seat) {
        // Count current members (excluding owner)
        const { count: memberCount } = await supabaseServer
          .from("profiles")
          .select("*", { count: "exact", head: true })
          .eq("team_id", team.id)
          .neq("user_id", team.owner_id);

        const membersCount = memberCount || 0;
        const newSeatsUsed = membersCount + 1; // +1 for owner

        if (newSeatsUsed > team.seat_count) {
          return NextResponse.json(
            { error: "Cannot enable owner seat: would exceed seat limit. Remove a team member first or increase seats." },
            { status: 400 }
          );
        }
      }

      updates.owner_uses_seat = ownerUsesSeat;
    }

    // Update team
    const { data: updatedTeam, error: updateError } = await supabaseServer
      .from("teams")
      .update(updates)
      .eq("id", team.id)
      .select()
      .single();

    if (updateError) {
      console.error("Error updating team settings:", updateError);
      return NextResponse.json(
        { error: "Failed to update team settings" },
        { status: 500 }
      );
    }

    console.log(`Updated team ${team.id} settings`);

    return NextResponse.json({
      success: true,
      team: {
        id: updatedTeam.id,
        name: updatedTeam.name,
        ownerUsesSeat: updatedTeam.owner_uses_seat,
      },
    });
  } catch (error) {
    console.error("Update team settings error:", error);
    return NextResponse.json(
      { error: "Failed to update team settings" },
      { status: 500 }
    );
  }
}

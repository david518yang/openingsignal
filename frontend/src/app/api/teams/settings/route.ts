import { NextRequest, NextResponse } from "next/server";
import { createServerClient, createServiceRoleClient } from "@/lib/supabase-server";

export const runtime = "nodejs";

/**
 * PATCH - Rename the team (owner only)
 * Body: { name: string }
 */
export async function PATCH(req: NextRequest) {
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
    const name = typeof body.name === "string" ? body.name.trim() : "";

    // Find team owned by user
    const { data: team, error: teamError } = await supabase
      .from("teams")
      .select("id")
      .eq("owner_id", userId)
      .single();

    if (teamError || !team) {
      return NextResponse.json(
        { error: "You do not own a team" },
        { status: 403 }
      );
    }

    if (!name) {
      return NextResponse.json(
        { error: "Team name cannot be empty" },
        { status: 400 }
      );
    }

    // Users cannot write teams; ownership is proven above.
    const { data: updatedTeam, error: updateError } = await createServiceRoleClient()
      .from("teams")
      .update({ name, updated_at: new Date().toISOString() })
      .eq("id", team.id)
      .select("id, name")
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

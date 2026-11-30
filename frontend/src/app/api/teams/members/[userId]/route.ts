import { NextRequest, NextResponse } from "next/server";
import { createServerClient, createServiceRoleClient } from "@/lib/supabase-server";

export const runtime = "nodejs";

/**
 * DELETE - Remove member from team (owner only)
 * Sets their profile.team_id = null, freeing up a seat
 */
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    const { userId: memberUserId } = await params;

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

    const ownerId = user.id;

    // Find team owned by user
    const { data: team, error: teamError } = await supabase
      .from("teams")
      .select("id, owner_id")
      .eq("owner_id", ownerId)
      .single();

    if (teamError || !team) {
      return NextResponse.json(
        { error: "You do not own a team" },
        { status: 403 }
      );
    }

    // Cannot remove owner
    if (memberUserId === team.owner_id) {
      return NextResponse.json(
        { error: "Cannot remove team owner" },
        { status: 400 }
      );
    }

    // RLS shows only the caller's own profile; ownership is proven above.
    const serviceClient = createServiceRoleClient();

    // Check if member belongs to this team
    const { data: memberProfile } = await serviceClient
      .from("profiles")
      .select("user_id, team_id")
      .eq("user_id", memberUserId)
      .eq("team_id", team.id)
      .single();

    if (!memberProfile) {
      return NextResponse.json(
        { error: "User is not a member of your team" },
        { status: 404 }
      );
    }

    // Remove member from team
    const { error: updateError } = await serviceClient
      .from("profiles")
      .update({ team_id: null })
      .eq("user_id", memberUserId)
      .eq("team_id", team.id);

    if (updateError) {
      console.error("Error removing team member:", updateError);

      return NextResponse.json(
        { error: "Failed to remove team member" },
        { status: 500 }
      );
    }

    console.log(`Removed user ${memberUserId} from team ${team.id}`);

    return NextResponse.json({
      success: true,
    });
  } catch (error) {
    console.error("Remove team member error:", error);

    return NextResponse.json(
      { error: "Failed to remove team member" },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase-server";
import { randomBytes } from "crypto";

export const runtime = "nodejs";

/**
 * POST - Regenerate invite code (owner only)
 * Invalidates the old link and creates a new one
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

    // Generate new invite code
    const newInviteCode = randomBytes(8).toString("hex");

    // Update team with new invite code
    const { data: updatedTeam, error: updateError } = await supabase
      .from("teams")
      .update({
        invite_code: newInviteCode,
        updated_at: new Date().toISOString(),
      })
      .eq("id", team.id)
      .select("invite_code")
      .single();

    if (updateError) {
      console.error("Error regenerating invite code:", updateError);

      return NextResponse.json(
        { error: "Failed to regenerate invite code" },
        { status: 500 }
      );
    }

    // Build new invite URL
    const origin = process.env.NEXT_PUBLIC_APP_URL || req.headers.get("origin") || req.nextUrl.origin;
    const inviteUrl = `${origin}/team/join/${updatedTeam.invite_code}`;

    console.log(`Regenerated invite code for team ${team.id}`);

    return NextResponse.json({
      success: true,
      inviteCode: updatedTeam.invite_code,
      inviteUrl,
    });
  } catch (error) {
    console.error("Regenerate invite code error:", error);

    return NextResponse.json(
      { error: "Failed to regenerate invite code" },
      { status: 500 }
    );
  }
}

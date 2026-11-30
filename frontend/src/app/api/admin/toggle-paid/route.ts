import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

const supabasePublishableKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_SUPABASE_PUBLISHABLE_KEY;

export async function POST(req: NextRequest) {
  try {
    // Get auth token from Authorization header
    const authHeader = req.headers.get("authorization");

    if (!authHeader) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Verify the token with Supabase
    const supabase = createClient(supabaseUrl!, supabasePublishableKey!);
    const token = authHeader.replace("Bearer ", "");

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { userId, tier } = await req.json();

    // Check if the current user is an admin
    const { data: profile } = await supabase
      .from("profiles")
      .select("is_admin")
      .eq("user_id", user.id)
      .single();

    const isAdmin = profile?.is_admin === true;

    // Security: Only admins can modify other users' status.
    // Non-admins can only modify their own status (or depending on requirements, non-admins shouldn't be able to modify tier at all).
    // Let's restrict tier modification to admins or self.
    if (userId !== user.id && !isAdmin) {
      return NextResponse.json(
        { error: "Unauthorized: Admin privileges required" },
        { status: 403 }
      );
    }

    // Update the user's tier in Supabase
    // Note: If RLS is enforced on profiles, the standard client might be restricted.
    // However, if the user is modifying their own, or if there's an RLS policy for admins, this will work.
    const { error: updateError } = await supabase
      .from("profiles")
      .update({ tier: tier || null })
      .eq("user_id", userId);

    if (updateError) {
      throw updateError;
    }

    return NextResponse.json({
      success: true,
      message: `User tier updated to ${tier}`,
    });
  } catch (error) {
    console.error("Error updating paid status:", error);

    return NextResponse.json(
      { error: "Failed to update paid status" },
      { status: 500 }
    );
  }
}

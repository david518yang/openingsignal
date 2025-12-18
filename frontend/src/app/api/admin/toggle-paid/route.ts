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

    // Security: Users can only modify their own status
    // For production, you'd want to add a proper admin check
    if (userId !== user.id) {
      return NextResponse.json(
        { error: "Can only modify your own status" },
        { status: 403 }
      );
    }

    // Update the user's tier in Supabase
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

import { auth } from "@clerk/nextjs/server";
import { clerkClient } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    // Verify the request is authenticated
    const { userId: authUserId } = await auth();

    if (!authUserId) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const { userId, paid } = await req.json();

    // Security: Users can only modify their own paid status
    // For production, you'd want to add a proper admin check
    if (userId !== authUserId) {
      return NextResponse.json(
        { error: "Can only modify your own paid status" },
        { status: 403 }
      );
    }

    // Update the user's public metadata
    const client = await clerkClient();
    await client.users.updateUser(userId, {
      publicMetadata: {
        paid: paid === true,
      },
    });

    return NextResponse.json({
      success: true,
      message: `User paid status updated to ${paid}`,
    });
  } catch (error) {
    console.error("Error updating paid status:", error);
    return NextResponse.json(
      { error: "Failed to update paid status" },
      { status: 500 }
    );
  }
}

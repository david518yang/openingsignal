import { auth, clerkClient } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";

const BACKEND_API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export async function POST(req: NextRequest) {
  try {
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const currentUser = await (await clerkClient()).users.getUser(userId);
    const userEmail = currentUser.emailAddresses[0]?.emailAddress;

    // Call backend API to create checkout session
    // Backend endpoint: POST /api/stripe/create-checkout-session
    const backendUrl = `${BACKEND_API_URL}/api/stripe/create-checkout-session`;

    const response = await fetch(backendUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        user_id: userId,
        email: userEmail,
      }),
    });

    if (!response.ok) {
      let error;
      try {
        error = await response.json();
      } catch {
        error = { detail: `Backend returned HTTP ${response.status}: ${response.statusText}` };
      }
      return NextResponse.json(
        {
          error: error?.detail || "Failed to create checkout session"
        },
        { status: response.status }
      );
    }

    const data = await response.json();

    return NextResponse.json({
      sessionId: data.session_id,
      url: data.url,
    });
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to create checkout session" },
      { status: 500 }
    );
  }
}

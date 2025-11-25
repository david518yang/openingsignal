import { useEffect } from "react";
import { useUser } from "@clerk/nextjs";

/**
 * Hook: Initialize user profile in Supabase after signup
 *
 * This hook ensures every new user has a profile record in Supabase
 * so the backend can query/update it without issues.
 *
 * Usage:
 *   export default function MyComponent() {
 *     useInitializeUserProfile();
 *     return <div>...</div>;
 *   }
 */
export function useInitializeUserProfile() {
  const { user, isLoaded } = useUser();

  useEffect(() => {
    if (!isLoaded || !user) {
      return;
    }

    // Initialize profile in background
    initializeUserProfile(user.id, user.primaryEmailAddress?.emailAddress);
  }, [user?.id, isLoaded]);
}

/**
 * Create user profile in Supabase if it doesn't exist
 *
 * This should be called:
 * 1. After user completes signup (on ClerkProvider mount)
 * 2. On landing page for all signed-in users
 * 3. As a safety check on protected pages
 *
 * It's safe to call multiple times - uses INSERT ... ON CONFLICT DO NOTHING
 */
async function initializeUserProfile(
  userId: string,
  email: string | undefined
) {
  try {
    console.log("[Profile Init] Checking profile for user:", userId);

    // Call a new endpoint on your backend
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/api/users/init-profile`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          user_id: userId,
          email: email,
        }),
      }
    );

    if (!response.ok) {
      console.error("[Profile Init] Error:", response.status, response.statusText);
      return;
    }

    const data = await response.json();
    console.log("[Profile Init] ✅ Profile initialized:", data);
  } catch (err) {
    console.error("[Profile Init] Exception:", err);
    // Don't throw - this is a background operation
    // User can still continue even if profile init fails
  }
}

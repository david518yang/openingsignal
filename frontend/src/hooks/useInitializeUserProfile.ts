'use client'

import { useEffect } from "react";
import { getSupabaseClient } from "@/lib/supabase-client";
import {
  guardOAuthSession,
  OAUTH_SIGNUP_BLOCKED_HREF,
  postOAuthGuard,
} from "@/lib/oauth-guard-client";
import { isReferralToken } from "@/lib/referrals";
import {
  readOAuthSignupUnlock,
  readReusableSignupUnlockFromClient,
} from "@/lib/signup-access";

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
// The hook asks once per user per page load. It used to run twice on every
// load: once from getSession and once from the auth listener's first event,
// each time calling oauth-guard and init-profile. Explicit callers (sign-up,
// auth callback, checkout) still call initializeUserProfile directly.
const initializedThisLoad = new Set<string>();

function initializeUserProfileOnce(
  userId: string,
  email: string | undefined,
  accessToken: string
) {
  if (initializedThisLoad.has(userId)) return;
  initializedThisLoad.add(userId);
  void initializeUserProfile(userId, email, accessToken);
}

export function useInitializeUserProfile() {
  useEffect(() => {
    const initializeProfile = async () => {
      const supabase = getSupabaseClient();

      if (!supabase) return;

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        return;
      }

      const userId = session.user.id;
      const email = session.user.email;

      // Root `/?code=` landings mint a session here, not on /auth/callback.
      initializeUserProfileOnce(userId, email, session.access_token);
    };

    initializeProfile();

    // Listen for auth changes
    const supabase = getSupabaseClient();

    if (!supabase) return;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (event === "SIGNED_IN" && session) {
          initializeUserProfileOnce(
            session.user.id,
            session.user.email,
            session.access_token
          );
        }
      }
    );

    return () => {
      subscription?.unsubscribe();
    };
  }, []);
}

/**
 * Create user profile in Supabase if it doesn't exist
 *
 * This should be called:
 * 1. After user completes signup (on auth state change)
 * 2. On landing page for all signed-in users
 * 3. As a safety check on protected pages
 *
 * It's safe to call multiple times. The API route inserts defaults for new
 * profiles and fills only missing tier/status fields on existing profiles.
 */
export async function initializeUserProfile(
  userId: string,
  email: string | undefined,
  accessToken?: string
) {
  try {
    console.log("[Profile Init] Checking profile for user:", userId);

    // Get Supabase session to get token
    const supabase = getSupabaseClient();

    if (!supabase) return;

    const sessionResult = accessToken
      ? null
      : await supabase.auth.getSession();

    const token = accessToken ?? sessionResult?.data.session?.access_token;

    if (!token) {
      console.error("[Profile Init] No session available");

      return;
    }

    const {
      data: { session: liveSession },
    } = await supabase.auth.getSession();

    const sessionForGuard =
      liveSession && liveSession.access_token === token ? liveSession : null;

    const guard = sessionForGuard
      ? await guardOAuthSession(sessionForGuard)
      : await postOAuthGuard(token, readOAuthSignupUnlock());

    if (guard.blocked) {
      await supabase.auth.signOut({ scope: "local" });

      if (
        typeof window !== "undefined" &&
        !window.location.pathname.startsWith("/sign-in")
      ) {
        window.location.replace(OAUTH_SIGNUP_BLOCKED_HREF);
      }

      return;
    }

    // Call Next.js Route Handler to initialize profile
    const response = await fetch("/api/users/init-profile", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        user_id: userId,
        email: email,
        signup_unlock: readReusableSignupUnlockFromClient() ?? undefined,
      }),
    });

    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      console.error("[Profile Init] Error:", response.status, response.statusText);

      if (
        response.status === 403 &&
        body &&
        typeof body === "object" &&
        "blocked" in body &&
        body.blocked
      ) {
        await supabase.auth.signOut({ scope: "local" });

        if (
          typeof window !== "undefined" &&
          !window.location.pathname.startsWith("/sign-in")
        ) {
          window.location.replace(OAUTH_SIGNUP_BLOCKED_HREF);
        }
      }

      return;
    }

    const data = await response.json();
    console.log("[Profile Init] ✅ Profile initialized:", data);

    // Attribute referral by token (not by invite email).
    await attributeReferralFromStorage(token);
  } catch (err) {
    console.error("[Profile Init] Exception:", err);
    // Don't throw - this is a background operation
    // User can still continue even if profile init fails
  }
}

async function attributeReferralFromStorage(accessToken: string) {
  if (typeof window === "undefined") return;

  const referralToken = localStorage.getItem("os_ref");

  if (!isReferralToken(referralToken)) return;

  try {
    const response = await fetch("/api/referrals/attribute", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ referral_token: referralToken }),
    });

    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      console.warn("[Referral Attribute] skipped:", body?.error || response.status);

      return;
    }

    console.log("[Referral Attribute] ✅ Referral linked to account");
  } catch (err) {
    console.warn("[Referral Attribute] Exception:", err);
  }
}

'use client'

import { useEffect } from "react";
import { getSupabaseClient } from "@/lib/supabase-client";
import { isReferralToken } from "@/lib/referrals";
import { getAttributionProperties } from "@/lib/mixpanel";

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

      // Initialize profile in background
      initializeUserProfile(userId, email);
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
          initializeUserProfile(session.user.id, session.user.email);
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

    const attribution = getAttributionProperties();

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
        utm_source: attribution.utm_source,
        utm_medium: attribution.utm_medium,
        utm_campaign: attribution.utm_campaign,
      }),
    });

    if (!response.ok) {
      console.error("[Profile Init] Error:", response.status, response.statusText);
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

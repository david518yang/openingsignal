'use client'

import { useEffect } from "react";
import { hasStoredSupabaseSession } from "@/lib/client-profile-cache";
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

const inflightInit = new Map<string, Promise<void>>();
const SESSION_INIT_PREFIX = "os_profile_init_v1:";

function hasCompletedSessionInit(userId: string): boolean {
  if (typeof window === "undefined") return false;

  try {
    return window.sessionStorage.getItem(`${SESSION_INIT_PREFIX}${userId}`) === "1";
  } catch {
    return false;
  }
}

function markSessionInitCompleted(userId: string): void {
  if (typeof window === "undefined") return;

  try {
    window.sessionStorage.setItem(`${SESSION_INIT_PREFIX}${userId}`, "1");
  } catch {
    /* optional */
  }
}

function hasPendingReferralOrUnlock(): boolean {
  if (typeof window === "undefined") return false;

  try {
    const ref = window.localStorage.getItem("os_ref");

    if (isReferralToken(ref)) return true;
  } catch {
    /* ignore */
  }

  return Boolean(readReusableSignupUnlockFromClient());
}

/**
 * Hook: Initialize user profile in Supabase after signup
 *
 * This hook ensures every new user has a profile record in Supabase
 * so the backend can query/update it without issues.
 */
export function useInitializeUserProfile() {
  useEffect(() => {
    // Skip loading @supabase/supabase-js on cold anonymous marketing pages.
    if (!hasStoredSupabaseSession()) return;

    let cancelled = false;
    let unsubscribe: (() => void) | null = null;

    void import("@/lib/supabase-client").then(({ getSupabaseClient }) => {
      if (cancelled) return;
      const supabase = getSupabaseClient();

      if (!supabase) return;

      const maybeInit = (
        userId: string,
        email: string | undefined,
        accessToken: string,
        force = false
      ) => {
        if (!force && hasCompletedSessionInit(userId) && !hasPendingReferralOrUnlock()) {
          return;
        }

        void initializeUserProfile(userId, email, accessToken);
      };

      void supabase.auth.getSession().then(({ data: { session } }) => {
        if (cancelled || !session) return;
        maybeInit(session.user.id, session.user.email, session.access_token);
      });

      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((event, session) => {
        if (cancelled) return;

        if (event === "SIGNED_IN" && session) {
          maybeInit(session.user.id, session.user.email, session.access_token);
        }
      });

      unsubscribe = () => subscription?.unsubscribe();
    });

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, []);
}

/**
 * Create user profile in Supabase if it doesn't exist
 *
 * Deduplicated per userId so concurrent mount + SIGNED_IN listeners never
 * fire duplicate `/api/users/init-profile` calls.
 */
export async function initializeUserProfile(
  userId: string,
  email: string | undefined,
  accessToken?: string
) {
  const existing = inflightInit.get(userId);

  if (existing) return existing;

  const task = (async () => {
    try {
      const { getSupabaseClient } = await import("@/lib/supabase-client");
      const supabase = getSupabaseClient();

      if (!supabase) return;

      const {
        data: { session: liveSession },
      } = await supabase.auth.getSession();

      const token = accessToken ?? liveSession?.access_token;

      if (!token) {
        console.error("[Profile Init] No session available");

        return;
      }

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

      markSessionInitCompleted(userId);

      // Attribute referral by token (not by invite email).
      await attributeReferralFromStorage(token);
    } catch (err) {
      console.error("[Profile Init] Exception:", err);
    }
  })().finally(() => {
    inflightInit.delete(userId);
  });

  inflightInit.set(userId, task);

  return task;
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
  } catch (err) {
    console.warn("[Referral Attribute] Exception:", err);
  }
}

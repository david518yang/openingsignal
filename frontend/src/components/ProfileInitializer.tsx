"use client";

import { useInitializeUserProfile } from "@/hooks/useInitializeUserProfile";

/**
 * ProfileInitializer - Safety net that ensures allowed users have a profile.
 *
 * OAuth Site URL is `/`, so `/?code=` used to mint a session here and skip
 * /auth/callback. initializeUserProfile now runs oauth-guard first and
 * init-profile refuses to insert a free ghost for blocked Google first-timers.
 */
export function ProfileInitializer({ children }: { children: React.ReactNode }) {
  useInitializeUserProfile();

  return <>{children}</>;
}

"use client";

import { useInitializeUserProfile } from "@/hooks/useInitializeUserProfile";

/**
 * ProfileInitializer - Safety net component that ensures user profiles exist
 *
 * This component should be placed in the root layout to catch any users
 * who might have slipped through without a profile being created.
 *
 * The primary profile creation happens in AuthCallbackClient.tsx, but this
 * serves as a belt-and-suspenders safety mechanism.
 */
export function ProfileInitializer({ children }: { children: React.ReactNode }) {
  useInitializeUserProfile();
  return <>{children}</>;
}

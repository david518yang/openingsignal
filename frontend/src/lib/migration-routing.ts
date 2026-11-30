import { hasPaidAccess, type OnboardingProfileSnapshot } from "./onboarding-routing";
import type { MigrationSource } from "./migration-flow";

export function resolveMigrationMode(
  userId: string,
  profile: (OnboardingProfileSnapshot & { is_internal?: boolean | null }) | null,
  source: MigrationSource | null,
  verificationToken: string | null,
): "transfer" | "switch" | "blocked" | "recover" {
  if (verificationToken) return "transfer";

  if (profile?.tier === "admin" || profile?.is_internal) return "blocked";

  if (source && source.userId !== userId) return "transfer";

  if (hasPaidAccess(profile)) return "switch";

  return "recover";
}

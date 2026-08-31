/**
 * First-time OAuth must not mint Opening Signal users unless the visitor
 * arrived on Matt's demo link or /migrate. Public self-serve stays closed.
 */
export const OAUTH_SIGNUP_BLOCKED_MESSAGE =
  "Google sign-in is only available for existing Opening Signal accounts. Book a demo to get access.";

export const OAUTH_SIGNUP_UNLOCK_COOKIE = "os_oauth_unlock";

export type OAuthSignupUnlock = "demo" | "migration";

const ALLOWED_SIGNUP_PROVIDERS = new Set(["", "email", "phone"]);

const OAUTH_PROVIDERS = new Set([
  "google",
  "apple",
  "azure",
  "facebook",
  "github",
  "gitlab",
  "bitbucket",
  "discord",
  "figma",
  "kakao",
  "keycloak",
  "linkedin",
  "linkedin_oidc",
  "notion",
  "slack",
  "spotify",
  "twitch",
  "twitter",
  "workos",
  "zoom",
]);

export function normalizeAuthProvider(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

export function isOAuthSignupProvider(provider: unknown): boolean {
  const normalized = normalizeAuthProvider(provider);
  if (ALLOWED_SIGNUP_PROVIDERS.has(normalized)) return false;
  return OAUTH_PROVIDERS.has(normalized) || Boolean(normalized);
}

export function normalizeOAuthSignupUnlock(
  value: unknown
): OAuthSignupUnlock | null {
  const normalized =
    typeof value === "string" ? value.trim().toLowerCase() : "";
  if (normalized === "demo" || normalized === "migration") return normalized;
  return null;
}

export function decideOAuthUserCreation(
  provider: unknown,
  options?: { unlock?: unknown }
): {
  allowed: boolean;
  error?: string;
} {
  if (!isOAuthSignupProvider(provider)) {
    return { allowed: true };
  }
  if (normalizeOAuthSignupUnlock(options?.unlock)) {
    return { allowed: true };
  }
  return { allowed: false, error: OAUTH_SIGNUP_BLOCKED_MESSAGE };
}

export function buildAuthCallbackHref(
  appUrl: string,
  extras?: Record<string, string | null | undefined>
): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(extras ?? {})) {
    if (value) params.set(key, value);
  }
  const query = params.toString();
  return `${appUrl}/auth/callback${query ? `?${query}` : ""}`;
}

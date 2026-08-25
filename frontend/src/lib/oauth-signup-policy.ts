/**
 * First-time OAuth must not mint Opening Signal users.
 * Email/password (and phone) remain the controlled signup path.
 */
export const OAUTH_SIGNUP_BLOCKED_MESSAGE =
  "Google sign-in is only available for existing Opening Signal accounts. Book a demo to get access.";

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

export function decideOAuthUserCreation(provider: unknown): {
  allowed: boolean;
  error?: string;
} {
  if (isOAuthSignupProvider(provider)) {
    return { allowed: false, error: OAUTH_SIGNUP_BLOCKED_MESSAGE };
  }
  return { allowed: true };
}

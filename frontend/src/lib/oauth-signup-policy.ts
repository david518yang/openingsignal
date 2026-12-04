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

export const AUTH_CALLBACK_PATH = "/auth/callback";

/** Tables oauth-guard must clear so a rejected /sign-in Google mint cannot stick. */
export const OAUTH_REJECT_CLEANUP_TABLES = [
  "signup_notification_state",
  "profiles",
] as const;

/** Brand-new OAuth sessions older than this are treated as existing accounts. */
export const NEW_OAUTH_USER_WINDOW_MS = 15 * 60 * 1000;

export function normalizePathname(pathname: string): string {
  const trimmed = pathname.trim();

  if (!trimmed || trimmed === "/") return "/";

  return trimmed.replace(/\/+$/, "") || "/";
}

export function isAuthCallbackPath(pathname: string): boolean {
  const path = normalizePathname(pathname);

  return path === AUTH_CALLBACK_PATH;
}

/**
 * Supabase Site URL is `/`, so Google returns `/?code=…` instead of
 * `/auth/callback`. Only the callback page should exchange that code.
 */
export function shouldDetectOAuthSessionInUrl(pathname: string): boolean {
  return isAuthCallbackPath(pathname);
}

export function shouldBounceOAuthReturnToCallback(
  pathname: string,
  searchParams: Pick<URLSearchParams, "get"> | string
): boolean {
  if (isAuthCallbackPath(pathname)) return false;
  // Salesforce codes belong to the server CRM callback, never Supabase sign-in.
  const path = normalizePathname(pathname);

  if (
    path === "/integrations/salesforce/callback" ||
    path === "/api/integrations/salesforce/callback" ||
    path === "/integrations/hubspot/callback" ||
    path === "/api/integrations/hubspot/callback" ||
    path === "/integrations/twenty/callback" ||
    path === "/api/integrations/twenty/callback"
  ) return false;

  const params =
    typeof searchParams === "string"
      ? new URLSearchParams(
          searchParams.startsWith("?") ? searchParams.slice(1) : searchParams
        )
      : searchParams;

  return Boolean(params.get("code") || params.get("access_token"));
}

export function isRecentlyCreatedAuthUser(
  createdAt: string | undefined,
  now = Date.now(),
  windowMs = NEW_OAUTH_USER_WINDOW_MS
): boolean {
  if (!createdAt) return false;
  const created = Date.parse(createdAt);

  return Number.isFinite(created) && now - created < windowMs;
}

/**
 * Post-hoc gate used by oauth-guard and init-profile. Existing paid/trialing
 * Google users and email identities are left alone.
 */
export function shouldRejectMintedOAuthUser(input: {
  provider: unknown;
  unlock?: unknown;
  createdAt?: string;
  now?: number;
  hasNonOAuthIdentity: boolean;
  hasPaidAccess: boolean;
}): { reject: boolean; error?: string } {
  const decision = decideOAuthUserCreation(input.provider, {
    unlock: input.unlock,
  });

  if (decision.allowed) {
    return { reject: false };
  }

  if (!isRecentlyCreatedAuthUser(input.createdAt, input.now)) {
    return { reject: false };
  }

  if (input.hasNonOAuthIdentity || input.hasPaidAccess) {
    return { reject: false };
  }

  return { reject: true, error: decision.error };
}

import { isReferralToken } from "./referrals";
import { isDemoAccessToken, isTeamInviteId } from "./checkout-eligibility";
import {
  OAUTH_SIGNUP_UNLOCK_COOKIE,
  normalizeOAuthSignupUnlock,
  isAuthCallbackPath,
  type OAuthSignupUnlock,
} from "./oauth-signup-policy";

/**
 * Matt's reusable post-demo share link uses this utm_source to unlock /sign-up.
 * Example: /sign-up?utm_source=demo&utm_medium=sales&utm_campaign=matt_demo
 */
export const DEMO_SIGNUP_UTM_SOURCE = "demo";
export const DEMO_SIGNUP_UTM_MEDIUM = "sales";
export const DEMO_SIGNUP_UTM_CAMPAIGN = "matt_demo";

/**
 * Account-migration share link. Skips the onboarding survey so a paid
 * subscription can be copied onto the new profile.
 * Example: /migrate or /sign-up?utm_source=migration
 */
export const MIGRATION_SIGNUP_UTM_SOURCE = "migration";

/** Mixpanel first-touch attribution; used as a fallback after email confirm. */
const ATTRIBUTION_STORAGE_KEY = "os_attribution";

/** sessionStorage key so unlock tokens survive captureSource stripping `ref`. */
export const SIGNUP_UNLOCK_STORAGE_KEY = "os_signup_unlock";
export const SIGNUP_TOKENS_STORAGE_KEY = "os_signup_tokens";

export type SignUpUnlockReason = "team" | "demo" | "referral" | "migration";

export type SignUpTokens = {
  team?: string | null;
  ref?: string | null;
  demo?: string | null;
  utmSource?: string | null;
  migrate?: string | null;
};

function normalized(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

export function isDemoSignupUtm(value: unknown): boolean {
  return normalized(value) === DEMO_SIGNUP_UTM_SOURCE;
}

export function isMigrationSignupUtm(value: unknown): boolean {
  return normalized(value) === MIGRATION_SIGNUP_UTM_SOURCE;
}

export function isMigrationSignupParam(value: unknown): boolean {
  const v = normalized(value);

  return v === "1" || v === "true" || v === "account" || v === "migration";
}

/**
 * Format-only client hint. Public self-serve is closed.
 *
 * Team IDs and referral tokens are still verified by `/api/signup/access`.
 * Matt's reusable `utm_source=demo` link and the `/migrate` account-transfer
 * link are shareable unlocks — they are not stored in the database.
 *
 * Unlock candidates:
 * - team invite UUID (`?team=`)
 * - Matt's post-demo link (`?utm_source=demo`)
 * - account migration (`/migrate`, `?utm_source=migration`, or `?migrate=1`)
 * - referral invite (`?ref=` 16-hex)
 * - optional leftover admin demo token (`?demo=` 32-hex)
 */
export function resolveSignUpAccess(input: {
  team?: string | null;
  utmSource?: string | null;
  ref?: string | null;
  demo?: string | null;
  migrate?: string | null;
  storedUnlock?: string | null;
}): SignUpUnlockReason | null {
  if (isTeamInviteId(input.team)) {
    return "team";
  }

  if (isMigrationSignupUtm(input.utmSource) || isMigrationSignupParam(input.migrate)) {
    return "migration";
  }

  if (isDemoSignupUtm(input.utmSource) || isDemoAccessToken(input.demo)) {
    return "demo";
  }

  if (isReferralToken(input.ref)) {
    return "referral";
  }

  const stored = normalized(input.storedUnlock);

  if (
    stored === "team" ||
    stored === "demo" ||
    stored === "referral" ||
    stored === "migration"
  ) {
    return stored;
  }

  return null;
}

export function captureSignUpTokensFromWindow(): SignUpTokens {
  if (typeof window === "undefined") return {};

  const params = new URLSearchParams(window.location.search);
  const stored = readSignUpTokens();

  const tokens: SignUpTokens = {
    team: params.get("team") || stored.team || null,
    ref: params.get("ref") || stored.ref || null,
    demo: params.get("demo") || stored.demo || null,
    utmSource: params.get("utm_source") || stored.utmSource || null,
    migrate: params.get("migrate") || stored.migrate || null,
  };

  rememberSignUpTokens(tokens);

  return tokens;
}

/**
 * Read unlock from the live URL + sessionStorage. Call during the first client
 * render (before MixpanelProvider's useEffect strips `ref`).
 */
export function captureSignUpUnlockFromWindow(): SignUpUnlockReason | null {
  if (typeof window === "undefined") return null;

  const routeUnlock = readSignupUnlockFromLocation();

  if (routeUnlock) {
    rememberSignUpUnlock(routeUnlock);

    return routeUnlock;
  }

  const tokens = captureSignUpTokensFromWindow();

  const reason = resolveSignUpAccess({
    team: tokens.team,
    utmSource: tokens.utmSource,
    ref: tokens.ref,
    demo: tokens.demo,
    migrate: tokens.migrate,
    storedUnlock: readOAuthSignupUnlockCookie() ?? readSignUpUnlock(),
  });

  if (reason) {
    rememberSignUpUnlock(reason);
  }

  return reason;
}

/**
 * Unlock reason for this browser after the query string may already be gone
 * (email confirmation, later init-profile calls).
 */
export function readReusableSignupUnlockFromClient(): SignUpUnlockReason | null {
  if (typeof window === "undefined") return null;

  const routeUnlock = readSignupUnlockFromLocation();

  if (routeUnlock) return routeUnlock;

  // Email links and OAuth can return in a new tab without sessionStorage.
  // Use the same shared cookie the server guard accepts.
  const cookieUnlock = readOAuthSignupUnlockCookie();

  if (cookieUnlock) return cookieUnlock;

  const stored = normalized(readSignUpUnlock());

  if (stored === "demo" || stored === "migration") {
    return stored;
  }

  const tokens = readSignUpTokens();
  const fromTokens = resolveSignUpAccess(tokens);

  if (fromTokens === "demo" || fromTokens === "migration") {
    return fromTokens;
  }

  try {
    const params = new URLSearchParams(window.location.search);

    const fromUrl = resolveSignUpAccess({
      utmSource: params.get("utm_source"),
      migrate: params.get("migrate"),
    });

    if (fromUrl === "demo" || fromUrl === "migration") {
      return fromUrl;
    }
  } catch {
    // Ignore malformed URLs.
  }

  try {
    const raw = localStorage.getItem(ATTRIBUTION_STORAGE_KEY);

    if (!raw) return null;
    const attribution = JSON.parse(raw) as { utm_source?: unknown };

    if (isMigrationSignupUtm(attribution.utm_source)) return "migration";

    if (isDemoSignupUtm(attribution.utm_source)) return "demo";
  } catch {
    return null;
  }

  return null;
}

/** Read the current flow before effects, profile initialization, or storage writes. */
export function resolveSignupUnlockFromLocation(
  pathname: string,
  search: string
): OAuthSignupUnlock | null {
  if (pathname.replace(/\/+$/, "") === "/migrate") return "migration";
  const params = new URLSearchParams(search);

  if (isAuthCallbackPath(pathname)) {
    const callbackUnlock = normalizeOAuthSignupUnlock(params.get("unlock"));

    if (callbackUnlock) return callbackUnlock;
  }

  if (isTeamInviteId(params.get("team"))) return null;

  if (isMigrationSignupUtm(params.get("utm_source")) || isMigrationSignupParam(params.get("migrate"))) {
    return "migration";
  }

  if (isDemoSignupUtm(params.get("utm_source"))) return "demo";

  return null;
}

function readSignupUnlockFromLocation(): OAuthSignupUnlock | null {
  if (typeof window === "undefined") return null;

  return resolveSignupUnlockFromLocation(window.location.pathname, window.location.search);
}

function readOAuthSignupUnlockCookie(): OAuthSignupUnlock | null {
  if (typeof document === "undefined") return null;

  try {
    const prefix = `${OAUTH_SIGNUP_UNLOCK_COOKIE}=`;

    const value = document.cookie.split(";").map((part) => part.trim())
      .find((part) => part.startsWith(prefix))?.slice(prefix.length);

    return normalizeOAuthSignupUnlock(value);
  } catch {
    return null;
  }
}

export function rememberSignUpUnlock(reason: SignUpUnlockReason): void {
  if (typeof window === "undefined") return;

  try {
    sessionStorage.setItem(SIGNUP_UNLOCK_STORAGE_KEY, reason);
  } catch {
    // Ignore quota / private-mode failures; URL params still gate access.
  }

  // Cookie survives the Google OAuth round-trip for /api/auth/oauth-guard.
  if (reason === "demo" || reason === "migration") {
    try {
      const secure =
        typeof window !== "undefined" && window.location.protocol === "https:"
          ? "; Secure"
          : "";

      const domain = ["openingsignal.com", "www.openingsignal.com"].includes(window.location.hostname)
        ? "; Domain=openingsignal.com"
        : "";

      document.cookie = `${OAUTH_SIGNUP_UNLOCK_COOKIE}=${reason}; Path=/; Max-Age=3600; SameSite=Lax${secure}${domain}`;
    } catch {
      // Ignore cookie failures; query param + sessionStorage still apply.
    }
  }
}

/** Demo and /migrate share links may mint a first-time Google account. */
export function readOAuthSignupUnlock(): OAuthSignupUnlock | null {
  return (
    readSignupUnlockFromLocation() ??
    normalizeOAuthSignupUnlock(readReusableSignupUnlockFromClient())
  );
}

export function readSignUpUnlock(): string | null {
  if (typeof window === "undefined") return null;

  try {
    return sessionStorage.getItem(SIGNUP_UNLOCK_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function rememberSignUpTokens(tokens: SignUpTokens): void {
  if (typeof window === "undefined") return;

  try {
    sessionStorage.setItem(SIGNUP_TOKENS_STORAGE_KEY, JSON.stringify(tokens));
  } catch {
    // Ignore quota / private-mode failures.
  }
}

export function readSignUpTokens(): SignUpTokens {
  if (typeof window === "undefined") return {};

  try {
    const raw = sessionStorage.getItem(SIGNUP_TOKENS_STORAGE_KEY);

    if (!raw) return {};
    const parsed = JSON.parse(raw) as SignUpTokens;

    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

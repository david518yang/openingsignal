import { isReferralToken } from "./referrals";
import { isDemoAccessToken, isTeamInviteId } from "./checkout-eligibility";

/**
 * Attribution-only UTM from older Matt demo links.
 * Never treat this as signup unlock or demo_completed.
 */
export const DEMO_SIGNUP_UTM_SOURCE = "demo";

/** sessionStorage key so unlock tokens survive captureSource stripping `ref`. */
export const SIGNUP_UNLOCK_STORAGE_KEY = "os_signup_unlock";
export const SIGNUP_TOKENS_STORAGE_KEY = "os_signup_tokens";

export type SignUpUnlockReason = "team" | "demo" | "referral";

export type SignUpTokens = {
  team?: string | null;
  ref?: string | null;
  demo?: string | null;
};

function normalized(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

/**
 * Format-only client hint. Public self-serve is closed.
 *
 * This is NOT the security gate. `/api/signup/access` and checkout
 * eligibility verify tokens against the database.
 *
 * Unlock candidates:
 * - team invite UUID (`?team=`)
 * - admin-issued demo token (`?demo=` 32-hex) — NOT `utm_source=demo`
 * - referral invite (`?ref=` 16-hex)
 */
export function resolveSignUpAccess(input: {
  team?: string | null;
  utmSource?: string | null;
  ref?: string | null;
  demo?: string | null;
  storedUnlock?: string | null;
}): SignUpUnlockReason | null {
  void input.utmSource;

  if (isTeamInviteId(input.team)) {
    return "team";
  }

  if (isDemoAccessToken(input.demo)) {
    return "demo";
  }

  if (isReferralToken(input.ref)) {
    return "referral";
  }

  const stored = normalized(input.storedUnlock);
  // Legacy sessionStorage "demo" from utm_source=demo is no longer a gate.
  if (stored === "team" || stored === "referral") {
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

  const tokens = captureSignUpTokensFromWindow();
  const reason = resolveSignUpAccess({
    team: tokens.team,
    ref: tokens.ref,
    demo: tokens.demo,
    storedUnlock: readSignUpUnlock(),
  });

  if (reason) {
    rememberSignUpUnlock(reason);
  }

  return reason;
}

export function rememberSignUpUnlock(reason: SignUpUnlockReason): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(SIGNUP_UNLOCK_STORAGE_KEY, reason);
  } catch {
    // Ignore quota / private-mode failures; URL params still gate access.
  }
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

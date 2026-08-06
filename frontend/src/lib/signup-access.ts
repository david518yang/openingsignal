import { isReferralToken } from "./referrals";

/** Matt's post-demo share link uses this utm_source to unlock /sign-up. */
export const DEMO_SIGNUP_UTM_SOURCE = "demo";

/** sessionStorage key so unlock survives captureSource stripping `ref`. */
export const SIGNUP_UNLOCK_STORAGE_KEY = "os_signup_unlock";

export type SignUpUnlockReason = "team" | "demo" | "referral";

function normalized(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

/**
 * Pure check: should the sign-up form render for these query / stored values?
 *
 * Public self-serve is closed. Unlock only via:
 * - team invite (`?team=`)
 * - Matt's demo link (`?utm_source=demo`)
 * - referral invite (`?ref=` 16-hex)
 *
 * `storedUnlock` (sessionStorage) covers the same browser tab after
 * captureSource strips `ref` from the URL — do not unlock from long-lived
 * localStorage `os_ref` alone, or a stale referral would reopen /sign-up.
 */
export function resolveSignUpAccess(input: {
  team?: string | null;
  utmSource?: string | null;
  ref?: string | null;
  storedUnlock?: string | null;
}): SignUpUnlockReason | null {
  if (typeof input.team === "string" && input.team.trim()) {
    return "team";
  }

  if (normalized(input.utmSource) === DEMO_SIGNUP_UTM_SOURCE) {
    return "demo";
  }

  if (isReferralToken(input.ref)) {
    return "referral";
  }

  const stored = normalized(input.storedUnlock);
  if (stored === "team" || stored === "demo" || stored === "referral") {
    return stored;
  }

  return null;
}

/**
 * Read unlock from the live URL + sessionStorage. Call during the first client
 * render (before MixpanelProvider's useEffect strips `ref`).
 */
export function captureSignUpUnlockFromWindow(): SignUpUnlockReason | null {
  if (typeof window === "undefined") return null;

  const params = new URLSearchParams(window.location.search);
  const reason = resolveSignUpAccess({
    team: params.get("team"),
    utmSource: params.get("utm_source"),
    ref: params.get("ref"),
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

export function readStoredReferralRef(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem("os_ref");
  } catch {
    return null;
  }
}

export const PASSWORD_RESET_PATH = "/reset-password";

export const MIN_PASSWORD_LENGTH = 8;

/** One reset email per address per window, per server instance. */
export const PASSWORD_RESET_COOLDOWN_MS = 60 * 1000;

export function normalizeResetEmail(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

export function isPlausibleEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/**
 * The link carries Supabase's hashed recovery token. The page verifies it
 * only when the user submits a new password, so mail scanners that open the
 * link cannot burn the token, and it works on any device or browser.
 */
export function buildPasswordResetUrl(origin: string, hashedToken: string): string {
  const url = new URL(PASSWORD_RESET_PATH, origin);
  url.searchParams.set("token_hash", hashedToken);
  url.searchParams.set("type", "recovery");

  return url.toString();
}

export function passwordProblem(password: string, confirm: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  }

  if (password !== confirm) return "The passwords do not match.";

  return null;
}

export function passwordResetEmailText(url: string): string {
  return [
    "Someone asked to reset the password for your OpeningSignal account.",
    "",
    "Set a new password here:",
    url,
    "",
    "This link works once and expires in 1 hour.",
    "If you usually sign in with Google, you can keep doing that instead.",
    "If you did not ask for this, ignore this email.",
  ].join("\n");
}

import { createHash, timingSafeEqual } from "node:crypto";

export const MOVE_ACCOUNT_PATH = "/move-account";

/**
 * Support-issued email move, stored on the auth user as
 * app_metadata.email_move. Users cannot write app_metadata, so only an
 * admin (SQL or service role) can issue one. The emailed link carries the
 * secret; we store only its sha256.
 */
export type EmailMoveGrant = {
  token_hash: string;
  new_email: string;
  expires_at: string;
};

export function hashMoveToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function readEmailMoveGrant(appMetadata: Record<string, unknown> | undefined): EmailMoveGrant | null {
  const raw = appMetadata?.email_move;

  if (!raw || typeof raw !== "object") return null;
  const grant = new Map(Object.entries(raw));
  const tokenHash = grant.get("token_hash");
  const newEmail = grant.get("new_email");
  const expiresAt = grant.get("expires_at");

  if (typeof tokenHash !== "string" || typeof newEmail !== "string" || typeof expiresAt !== "string") {
    return null;
  }

  return { token_hash: tokenHash, new_email: newEmail.trim().toLowerCase(), expires_at: expiresAt };
}

/** True only for a live grant whose hash and target email both match. */
export function grantAllows(
  grant: EmailMoveGrant | null,
  token: string,
  email: string,
  now = Date.now()
): boolean {
  if (!grant || !/^[a-f0-9]{64}$/.test(token)) return false;

  const expires = Date.parse(grant.expires_at);

  if (!Number.isFinite(expires) || expires <= now) return false;

  if (grant.new_email !== email.trim().toLowerCase()) return false;

  const expected = Buffer.from(grant.token_hash, "hex");
  const actual = Buffer.from(hashMoveToken(token), "hex");

  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export function buildMoveAccountUrl(origin: string, userId: string, token: string, email: string): string {
  const url = new URL(MOVE_ACCOUNT_PATH, origin);
  url.searchParams.set("u", userId);
  url.searchParams.set("token", token);
  url.searchParams.set("email", email);

  return url.toString();
}

import { savedEvidenceRecords } from "./saved-evidence";
import { instagramHandle } from "./instagram-evidence";

/**
 * Which Instagram accounts the lead may present as its own.
 *
 * Mirror of `VERIFIED_ATTACH_STRENGTHS` in openingsignal_backend
 * `scripts/utils/instagram_handle_verify.py` (the only strengths that may stamp
 * `instagram_handle_search_verified`). City-only and name-only matches, a
 * missing strength, and a bare `resolver_verdict: true` are NOT a positive
 * attach. Keep this set in sync with the backend constant.
 */
export const VERIFIED_ATTACH_STRENGTHS: ReadonlySet<string> = new Set([
  "street",
  "zip",
  "link_in_bio_site",
  "own_website",
  "link_in_bio_address",
  "link_in_bio_maps",
]);

/** Evidence lanes that claim an account is the lead's own (backend EVIDENCE_SOURCES). */
const ACCOUNT_CLAIM_LANES = ["instagram_analysis", "instagram_handle_search"] as const;

type RecordValue = Record<string, unknown>;
const record = (value: unknown): RecordValue =>
  value && typeof value === "object" && !Array.isArray(value) ? value as RecordValue : {};

function profileUrlHandle(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const match = value.match(/instagram\.com\/([^/?#]+)/i);
  return match ? instagramHandle(match[1]) : null;
}

/** The account an evidence record is about. */
export function instagramEvidenceHandle(raw: unknown): string | null {
  const r = record(raw);
  const account = record(r.account);
  return [r.instagram_handle, r.handle, r.source_handle, account.handle, account.username]
    .map(instagramHandle).find(Boolean)
    ?? profileUrlHandle(r.profile_url) ?? profileUrlHandle(account.profile_url) ?? null;
}

/** The verifier's attach strength stored on an evidence record, if any. */
export function instagramEvidenceStrength(raw: unknown): string | null {
  const r = record(raw);
  const strength = r.match_strength ?? record(r.profile_verification).match_strength;
  return typeof strength === "string" && strength.trim() ? strength.trim() : null;
}

/**
 * An operator cleared the lead's handle (`user_cleared`, or the ad-hoc
 * "cleared_false_positive_matt_..." spellings Jarvis wrote). Evidence rows for
 * the cleared account stay in the database; they no longer vouch for anything.
 */
export function instagramHandleWasCleared(source: unknown): boolean {
  return typeof source === "string" && /(^|_)(user_cleared|cleared|false_positive|rejected)(_|$)/i.test(source);
}

export interface InstagramVerification {
  /** Accounts the panel may show as the lead's own. */
  verified: ReadonlySet<string>;
  isVerified(handle: unknown): boolean;
}

/**
 * The lead's column `instagram_handle`, plus any account an Instagram evidence
 * row verified with a strength in VERIFIED_ATTACH_STRENGTHS (and did not
 * reject). Everything else is unverified, whatever its label or confidence.
 */
export function instagramVerification(lead: {
  instagram_handle?: unknown;
  instagram_handle_source?: unknown;
  evidence?: unknown;
}): InstagramVerification {
  const verified = new Set<string>();
  const column = instagramHandle(lead.instagram_handle);
  if (column) verified.add(column);
  if (!instagramHandleWasCleared(lead.instagram_handle_source)) {
    const evidence = record(lead.evidence);
    for (const lane of ACCOUNT_CLAIM_LANES) {
      for (const raw of savedEvidenceRecords(evidence[lane])) {
        const r = record(raw);
        if (r.resolver_verdict === false || r.found === false || r.revoked_at) continue;
        const strength = instagramEvidenceStrength(r);
        const handle = instagramEvidenceHandle(r);
        if (handle && strength && VERIFIED_ATTACH_STRENGTHS.has(strength)) verified.add(handle);
      }
    }
  }
  return {
    verified,
    isVerified: (handle: unknown) => {
      const normalized = instagramHandle(typeof handle === "string" ? handle.replace(/^@/, "") : handle);
      return Boolean(normalized && verified.has(normalized));
    },
  };
}

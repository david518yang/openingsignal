import { savedEvidenceRecords } from "@/lib/saved-evidence";
import { withPublicWebsiteCandidates } from "@/lib/web-presence-resolved";

/**
 * Soft-revoked evidence handling.
 *
 * The backend follows a hide-don't-delete policy: instead of deleting a
 * retracted evidence row it stamps `revoked_at` (plus `revoked_reason` /
 * `revoked_run_id`) inside the row's `raw_data` JSON — see backend
 * scripts/one_off/refresh_not_open_instagram_profiles_2026_05_29.py.
 * Revoked payloads must never render for customers or admins.
 *
 * Primary filtering happens at the data-fetch layer
 * (src/app/api/restaurants/[id]/route.ts queries with
 * `.is("raw_data->>revoked_at", null)` and skips revoked rows during merge).
 * These helpers are the shared guard for that layer and the UI backstop.
 */

/** True when a single evidence payload carries a truthy `revoked_at`. */
export function isRevokedEvidencePayload(payload: unknown): boolean {
  return Boolean(
    payload &&
      typeof payload === "object" &&
      !Array.isArray(payload) &&
      (payload as Record<string, unknown>).revoked_at
  );
}

/**
 * Strip revoked per-source payloads from a merged evidence blob
 * (`{ source: payload | payload[] }`). Returns null when nothing survives.
 */
export function stripRevokedEvidence(evidence: unknown): unknown {
  if (!evidence || typeof evidence !== "object" || Array.isArray(evidence)) {
    return evidence;
  }

  const out: Record<string, unknown> = {};

  for (const [source, payload] of Object.entries(
    evidence as Record<string, unknown>
  )) {
    const excluded = (entry: unknown) => isRevokedEvidencePayload(entry) || (
      source.startsWith("instagram") && entry !== null && typeof entry === "object" &&
      (entry as Record<string, unknown>).resolver_verdict === false
    );

    if (Array.isArray(payload)) {
      const kept = payload.filter((entry) => !excluded(entry));

      if (kept.length > 0) out[source] = kept;
      continue;
    }

    if (!excluded(payload)) out[source] = payload;
  }

  return Object.keys(out).length > 0 ? out : null;
}

/** The records of an Instagram payload that the resolver did not match to another business. */
function matchedInstagramRecords(payload: unknown): unknown {
  const records = savedEvidenceRecords(payload);
  const matched = records.filter((record) => record.resolver_verdict !== false);

  if (matched.length === records.length) return payload;

  return matched.length > 1 ? matched : matched[0];
}

function narrowCandidates(payload: unknown): unknown {
  if (Array.isArray(payload)) return payload.map(narrowCandidates);

  if (!payload || typeof payload !== "object") return payload;

  return withPublicWebsiteCandidates(Object.fromEntries(Object.entries(payload)));
}

/**
 * Evidence for one lead, after the drops that only the server can make.
 *
 * `toPublicLead` strips `resolver_verdict`, so the browser cannot tell that an
 * Instagram record was rejected: drop the record here. It also narrows
 * `website_candidates` to the site the card presents.
 */
export function publicEvidenceRecords(evidence: unknown): unknown {
  const active = stripRevokedEvidence(evidence);

  if (!active || typeof active !== "object" || Array.isArray(active)) return active;
  const out: Record<string, unknown> = {};

  for (const [source, payload] of Object.entries(active)) {
    const lane = source.split(":")[0];
    let kept = payload;

    if (lane.startsWith("instagram")) kept = matchedInstagramRecords(payload);
    else if (lane === "web_presence" || lane === "web_research") kept = narrowCandidates(payload);

    if (kept !== undefined) out[source] = kept;
  }

  return Object.keys(out).length > 0 ? out : null;
}

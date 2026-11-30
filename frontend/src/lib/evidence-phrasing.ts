/**
 * Turning a filing into the thing a rep wants to know.
 *
 * A card built around the document answers "what is this record". A rep is
 * asking something else: how fresh is this, how big is the job, and what will
 * the place actually be. Every helper here reads a fact the record already
 * states — none of them predicts an opening date or invents a stage, because a
 * confident guess about timing is exactly the error that costs a call.
 */

const DAY = 86_400_000;

export interface EvidenceAge {
  /** Short relative form for the card: "6d", "3w", "5mo". */
  short: string;
  /** Long form for the tooltip: "6 days ago". */
  long: string;
  /** True inside 90 days — the window where a filing is still news. */
  isFresh: boolean;
}

/**
 * How long ago, in the form a rep reads fastest.
 *
 * "MAR 16, 2026" makes the reader do subtraction. "3w" does not, and whether a
 * permit was pulled last week or last year is the difference between a call now
 * and a call in six months. The exact date stays in the tooltip.
 */
export function evidenceAge(value: string | null | undefined, now = Date.now()): EvidenceAge | null {
  if (!value) return null;
  const then = new Date(value).getTime();

  if (!Number.isFinite(then)) return null;

  const days = Math.floor((now - then) / DAY);

  // A future-dated record (a scheduled hearing, an expiry) reads forward.
  if (days < 0) {
    const ahead = Math.abs(days);

    if (ahead < 30) return { short: `in ${ahead}d`, long: `in ${ahead} days`, isFresh: true };
    const months = Math.round(ahead / 30);

    return { short: `in ${months}mo`, long: `in ${months} months`, isFresh: true };
  }

  if (days === 0) return { short: "today", long: "today", isFresh: true };

  if (days === 1) return { short: "1d", long: "yesterday", isFresh: true };

  if (days < 21) return { short: `${days}d`, long: `${days} days ago`, isFresh: true };

  if (days < 60) {
    const weeks = Math.round(days / 7);

    return { short: `${weeks}w`, long: `${weeks} weeks ago`, isFresh: true };
  }

  const months = Math.round(days / 30);

  if (months < 24) {
    return { short: `${months}mo`, long: `${months} months ago`, isFresh: days <= 90 };
  }

  const years = (days / 365).toFixed(days < 365 * 10 ? 1 : 0).replace(/\.0$/, "");

  return { short: `${years}y`, long: `${years} years ago`, isFresh: false };
}

/**
 * What a licence type means for the room.
 *
 * The agency writes "47". The rep needs "full bar", because a full bar is a
 * different venue, a different fit-out budget and a different conversation than
 * beer and wine. This is a direct reading of the CA ABC type table, not an
 * inference — an unknown code returns null rather than a guess.
 */
const CA_ABC_PROGRAM: Record<string, string> = {
  "40": "Beer only",
  "41": "Beer & wine",
  "42": "Beer & wine bar",
  "47": "Full bar",
  "48": "Full bar",
  "49": "Full bar",
  "51": "Club bar",
  "52": "Club bar",
  "57": "Club bar",
  "61": "Beer bar",
  "70": "Full bar",
  "75": "Brewpub",
  "23": "Brewery",
  "02": "Winery",
  "20": "Off-sale beer & wine",
  "21": "Off-sale liquor",
};

export function alcoholProgramLabel(
  licenseType: unknown,
  licenseTypeLabel?: unknown
): string | null {
  const fromLabel =
    typeof licenseTypeLabel === "string"
      ? licenseTypeLabel.match(/type\s*(\d{1,2})/i)?.[1]
      : null;

  const raw =
    fromLabel ??
    (typeof licenseType === "number"
      ? String(licenseType)
      : typeof licenseType === "string"
        ? licenseType.trim().match(/^\d{1,2}/)?.[0]
        : null);

  if (!raw) return null;

  return CA_ABC_PROGRAM[raw] ?? CA_ABC_PROGRAM[raw.padStart(2, "0")] ?? null;
}

/** Statuses safe to fuse into a headline verb phrase. Anything else stays a
 *  separate dim clause, because "Building permit EC Online Submission" is
 *  worse than two honest fragments. */
const FILING_VERBS: Record<string, string> = {
  approved: "approved",
  issued: "issued",
  active: "active",
  complete: "completed",
  completed: "completed",
  finaled: "finaled",
  final: "finaled",
  pending: "pending",
  submitted: "submitted",
  received: "received",
  filed: "filed",
  expired: "expired",
  inactive: "inactive",
  closed: "closed",
  withdrawn: "withdrawn",
  denied: "denied",
};

/** Verbs that mean the agency said yes — the rep's buy signal. */
export const MILESTONE_VERBS = new Set([
  "approved",
  "issued",
  "active",
  "completed",
  "finaled",
]);

export function filingVerb(status: string | null | undefined): string | null {
  const key = (status ?? "").trim().toLowerCase();

  if (!key) return null;

  if (FILING_VERBS[key]) return FILING_VERBS[key];
  const single = key.split(/\s+/);

  if (single.length === 1 && FILING_VERBS[single[0]]) return FILING_VERBS[single[0]];

  return null;
}

export interface FilingHeadline {
  text: string;
  verb: string | null;
  isMilestone: boolean;
  residualStatus: string | null;
}

/** "Building Permit" + "ISSUED" -> "Building permit issued". */
export function filingHeadline(
  title: string,
  status: string | null | undefined
): FilingHeadline {
  const verb = filingVerb(status);
  const noun = title.charAt(0).toUpperCase() + title.slice(1).toLowerCase();

  return {
    text: verb ? `${noun} ${verb}` : noun,
    verb,
    isMilestone: Boolean(verb && MILESTONE_VERBS.has(verb)),
    residualStatus: verb ? null : (status ?? null),
  };
}

/** Money, at the precision a reader can hold: "$1.2M", "$450K". */
export function compactMoney(value: unknown): string | null {
  const n =
    typeof value === "number"
      ? value
      : typeof value === "string"
        ? Number(value.replace(/[$,\s]/g, ""))
        : NaN;

  if (!Number.isFinite(n) || n <= 0) return null;

  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1).replace(/\.0$/, "")}M`;

  if (n >= 1_000) return `$${Math.round(n / 1_000)}K`;

  return `$${Math.round(n)}`;
}

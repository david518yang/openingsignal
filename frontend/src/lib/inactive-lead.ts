import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * What a shared lead link shows once the lead is off the map.
 *
 * Newsletter emails link to `/restaurantmap?id=<lead id>`. When a sent lead
 * is later shown to be wrong, backend `lead_ops retire` keeps the prod row
 * but hides it (display_eligible=false) and marks it with a
 * `retired:<reason>` tag plus `opening_estimate_json.retired = {reason, ...}`.
 * Other hidden rows (holds, demotions) are hidden by the display evaluator.
 *
 * The detail API answers those ids with 410 and this notice instead of a bare
 * 404, so the map can say why the lead is gone. The notice carries only the
 * venue name and a plain-English reason. Nothing else from the row leaves the
 * server, and ids with no prod row stay a plain 404.
 */
export type InactiveLeadStatus = "retired" | "hidden";

export type InactiveLeadNotice = {
  status: InactiveLeadStatus;
  name: string;
  reason_label: string | null;
};

/** Reasons `lead_ops retire` accepts (backend RETIRE_REASONS). */
export const RETIRE_REASON_LABELS: Record<string, string> = {
  already_operational: "It has been open for a while.",
  non_restaurant: "It is not a restaurant.",
  residential_no_signal: "No restaurant is opening at this address.",
  closed: "It has closed.",
  abandoned: "The project is no longer happening.",
  duplicate: "It was merged into another lead.",
};

const RETIRED_PREFIX = "retired:";

// Display-evaluator reasons (display_eligible_reason, "|"-joined) that say for
// certain why a lead left the map. Holds and reviews are left unlabeled: those
// leads can come back, so the notice must not call them finished.
const HIDDEN_REASON_TO_RETIRE_REASON: Array<[RegExp, string]> = [
  [/^non_restaurant_(brand|name|entity)$/, "non_restaurant"],
  [/^(operational_status_established|established_maps_refiling|known_established_brand)$/, "already_operational"],
  [/^(duplicate_suppressed|contradiction_duplicate)(:|$)/, "duplicate"],
];

/** Holds we can explain. The lead can come back, so the headline must not call it finished. */
export const HOLD_REASON_LABELS = new Map([
  ["maps_age_not_measured", "We are checking how long it has been open at this address."],
  ["maps_all_reviews_young", "It has opened. We are updating its status."],
]);

const OPERATIONAL_STATUS_TO_RETIRE_REASON: Record<string, string> = {
  established: "already_operational",
  closed: "closed",
  permanently_closed: "closed",
};

export type InactiveLeadRow = {
  name?: unknown;
  tags?: unknown;
  display_eligible?: unknown;
  display_eligible_reason?: unknown;
  operational_status?: unknown;
  opening_estimate_json?: unknown;
};

function retiredRecord(row: InactiveLeadRow): unknown {
  let blob = row.opening_estimate_json;

  if (typeof blob === "string") {
    try {
      blob = JSON.parse(blob);
    } catch {
      return null;
    }
  }

  if (!blob || typeof blob !== "object" || Array.isArray(blob)) return null;

  return (blob as { retired?: unknown }).retired ?? null;
}

/** `<reason>` when a person retired this lead (tag or dated record), else null. */
export function retiredReason(row: InactiveLeadRow): string | null {
  if (Array.isArray(row.tags)) {
    for (const tag of row.tags) {
      if (typeof tag !== "string") continue;
      const text = tag.trim();

      if (text.toLowerCase().startsWith(RETIRED_PREFIX)) {
        return text.slice(RETIRED_PREFIX.length).trim().toLowerCase() || "unspecified";
      }
    }
  }

  const record = retiredRecord(row);

  if (record && typeof record === "object" && !Array.isArray(record)) {
    const reason = (record as { reason?: unknown }).reason;

    if (typeof reason === "string" && reason.trim()) return reason.trim().toLowerCase();
  }

  if (typeof row.display_eligible_reason === "string") {
    for (const token of row.display_eligible_reason.split("|")) {
      const text = token.trim();

      if (text.toLowerCase().startsWith(RETIRED_PREFIX)) {
        return text.slice(RETIRED_PREFIX.length).trim().toLowerCase() || "unspecified";
      }
    }
  }

  return null;
}

function hiddenReason(row: InactiveLeadRow): string | null {
  if (typeof row.display_eligible_reason === "string") {
    for (const token of row.display_eligible_reason.split("|")) {
      const text = token.trim().toLowerCase();

      for (const [pattern, reason] of HIDDEN_REASON_TO_RETIRE_REASON) {
        if (pattern.test(text)) return reason;
      }
    }
  }

  if (typeof row.operational_status === "string") {
    return OPERATIONAL_STATUS_TO_RETIRE_REASON[row.operational_status.trim().toLowerCase()] ?? null;
  }

  return null;
}

function holdLabel(row: InactiveLeadRow): string | null {
  const tokens = String(row.display_eligible_reason ?? "").split("|");
  const held = tokens.find((token) => HOLD_REASON_LABELS.has(token));

  return held ? (HOLD_REASON_LABELS.get(held) ?? null) : null;
}

/**
 * The public notice for a prod row that is off the map, or null when the row
 * is visible (or missing). Only the name and a reason label come out.
 */
export function inactiveLeadFromProdRow(
  row: InactiveLeadRow | null | undefined
): InactiveLeadNotice | null {
  if (!row || row.display_eligible === true) return null;
  const name = typeof row.name === "string" && row.name.trim() ? row.name.trim() : "This lead";
  const retired = retiredReason(row);

  if (retired) {
    return { status: "retired", name, reason_label: RETIRE_REASON_LABELS[retired] ?? null };
  }

  const hidden = hiddenReason(row);

  return { status: "hidden", name, reason_label: hidden ? RETIRE_REASON_LABELS[hidden] : holdLabel(row) };
}

/** Looks up a hidden prod row by id. Reads only the columns the notice needs. */
export async function findInactiveLead(
  supabase: SupabaseClient,
  id: string
): Promise<InactiveLeadNotice | null> {
  const { data, error } = await supabase
    .from("restaurants_prod")
    .select("name:restaurant_name,tags,display_eligible,display_eligible_reason,operational_status,opening_estimate_json")
    .eq("id", id)
    .maybeSingle();

  // A failed read is not "no such lead": it would hide the notice behind a plain 404.
  if (error) throw new Error(`Hidden lead lookup failed: ${error.message}`);

  return inactiveLeadFromProdRow(data as InactiveLeadRow | null);
}

/**
 * Headline for the map notice. A retired lead, or one hidden for a known
 * final reason, is no longer an active opening. A lead on hold or hidden for
 * review can come back, so it only says the lead is off the map.
 */
export function inactiveLeadHeadline(notice: Pick<InactiveLeadNotice, "status" | "name" | "reason_label">): string {
  const holdLabels = new Set(HOLD_REASON_LABELS.values());
  const definite = notice.status === "retired" || (notice.reason_label ? !holdLabels.has(notice.reason_label) : false);

  return definite
    ? `${notice.name} is no longer an active opening`
    : `${notice.name} is no longer on the map`;
}

/** Parses a 410 body from /api/restaurants/[id]; null when it is not a notice. */
export function parseInactiveLeadNotice(body: unknown): InactiveLeadNotice | null {
  if (!body || typeof body !== "object") return null;
  const { status, name, reason_label } = body as Record<string, unknown>;

  if (status !== "retired" && status !== "hidden") return null;

  if (typeof name !== "string" || !name.trim()) return null;

  return {
    status,
    name: name.trim(),
    reason_label: typeof reason_label === "string" && reason_label.trim() ? reason_label.trim() : null,
  };
}

/** Thrown by `api.getRestaurant` when a shared link points at a lead off the map. */
export class InactiveLeadError extends Error {
  notice: InactiveLeadNotice;
  constructor(notice: InactiveLeadNotice) {
    super("LEAD_NO_LONGER_ACTIVE");
    this.name = "InactiveLeadError";
    this.notice = notice;
  }
}

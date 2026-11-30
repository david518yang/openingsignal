import { contactRolePresentation } from "@/lib/contact-presentation";
import { customerSourceUrl, type DisplaySource, type PersonDisplaySource } from "@/lib/customer-source-links";
import type { PersonRoleEvidence } from "@/lib/person-contacts";

/**
 * What a contact card cites, decided once. The card used to print the same
 * article three times (as the role's citation, as the name's citation, and as a
 * role-evidence row with a bare "· Source" token). Here every fact that one
 * link supports collapses into a single citation of that link, and label-only
 * provenance shows only when no link exists at all.
 */

const REVIEW_STATUS = /rejected|revoked|held|unverified|conflict|candidate|superseded/i;
const FIELD_ORDER = ["Name", "Role", "Phone", "Email"];

export type CardSource = { label: string; url: string | null; fields: string[] };

export type CardSourceLine = {
  /** Linked citations when any exist, else label-only provenance. */
  sources: CardSource[];
  /** True when the sources support different fields, so each needs its field named. */
  showFields: boolean;
  /** At least one citation opens a page. Label-only entries then stay only for facts no link supports. */
  linked: boolean;
};

function hostOf(url: string): string {
  try { return new URL(url).hostname.replace(/^www\./, "").toLowerCase(); } catch { return ""; }
}

/** "Co-owner role" and "Name" are both facts the same page proves; name the field, not the role. */
function collapseField(field: string): string {
  return /\brole$/i.test(field) ? "Role" : field;
}

/**
 * One citation per source. Two links under one service label (two Google Maps
 * URLs for one place) merge into one citation. Label-only provenance is
 * dropped as soon as any citation links.
 */
export function cardSourceLine(sources: Array<DisplaySource & { fields?: string[] }>): CardSourceLine {
  const merged = new Map<string, CardSource>();

  for (const source of sources) {
    const url = customerSourceUrl(source.url);
    const label = source.label.trim();

    if (!url && !label) continue;

    // A named service or record type ("Google Maps", "Business filing") is one
    // source however many of its pages are cited; a host-style label is not.
    const key = url && (!label || label.includes("."))
      ? `url:${url}`
      : `label:${label.toLowerCase()}`;

    const fields = (source.fields ?? []).map(collapseField);
    const current = merged.get(key);

    if (current) {
      if (!current.url && url) current.url = url;

      for (const field of fields) if (!current.fields.includes(field)) current.fields.push(field);
      continue;
    }

    merged.set(key, { label: label || hostOf(url!), url, fields: Array.from(new Set(fields)) });
  }

  const all = Array.from(merged.values());
  const linked = all.filter(source => source.url);
  const linkedFields = new Set(linked.flatMap(source => source.fields));

  // Label-only provenance survives only for a fact no link supports (a filing
  // phone on a card whose name and role an article proves).
  const shown = linked.length
    ? all.filter(source => source.url || (source.fields.length > 0 && !source.fields.every(field => linkedFields.has(field))))
    : all;

  // Links first, then any label-only fact; each source's fields in reading order.
  shown.sort((a, b) => Number(Boolean(b.url)) - Number(Boolean(a.url)));

  for (const source of shown) {
    source.fields.sort((a, b) => FIELD_ORDER.indexOf(a) - FIELD_ORDER.indexOf(b));
  }

  const fieldSets = new Set(shown.map(source => source.fields.join("|")));

  return { sources: shown, showFields: shown.length > 1 && fieldSets.size > 1, linked: linked.length > 0 };
}

export function personCardSources(sources: PersonDisplaySource[]): CardSourceLine {
  return cardSourceLine(sources);
}

export type RoleNote = { label: string; kind: "review" | "unlinked" };

const roleWords = (roles: string[]) =>
  contactRolePresentation(roles).label.split(" · ").filter(Boolean);

/**
 * Role claims worth a line of their own. A claim whose roles a linked citation
 * already proves adds nothing beside the role label, so it is silent. What
 * remains: a claim flagged for review, or roles no citation on the card
 * supports while other facts do link (so the reader knows which part is
 * unproven). When nothing on the card links, the single source line already
 * says so, and no per-role note repeats it.
 */
export function roleNotes(claims: PersonRoleEvidence[] = [], cardHasLink: boolean): RoleNote[] {
  const supported = claims.filter(claim => !REVIEW_STATUS.test(claim.status) && claim.sources.some(source => source.url));
  const covered = new Set(supported.flatMap(claim => roleWords(claim.roles).map(word => word.toLowerCase())));
  const review = new Map<string, RoleNote>();
  const unlinked: string[] = [];

  for (const claim of claims) {
    const words = roleWords(claim.roles);

    if (REVIEW_STATUS.test(claim.status)) {
      const label = words.join(" · ") || "Role not recorded";
      review.set(label.toLowerCase(), { label, kind: "review" });
      continue;
    }

    if (claim.sources.some(source => source.url) || !cardHasLink) continue;

    for (const word of words) {
      const key = word.toLowerCase();

      if (!covered.has(key) && !unlinked.some(known => known.toLowerCase() === key)) unlinked.push(word);
    }
  }

  const notes = Array.from(review.values());

  if (unlinked.length) notes.push({ label: unlinked.join(" · "), kind: "unlinked" });

  return notes;
}

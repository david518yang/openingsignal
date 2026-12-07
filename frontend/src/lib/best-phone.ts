import { contactKey } from "@/lib/contact-attribution";
import type { SavedContactPhone } from "@/lib/contact-enrichment-access";

interface ContactLineValue {
  kind: "phone" | "email";
  value: string;
}

export interface BestPhoneOrder<T extends ContactLineValue> {
  contacts: T[];
  /** contactKey of the marked phone, or null when nothing is marked. */
  bestPhoneKey: string | null;
}

/**
 * Puts the person's main phone (the lookup's best number) first and returns
 * its key so the card can mark it. Marks nothing when the person has fewer
 * than two phones: one number needs no "best" mark.
 */
export function orderBestPhoneFirst<T extends ContactLineValue>(
  contacts: T[],
  primaryPhone: string | null
): BestPhoneOrder<T> {
  const phoneCount = contacts.reduce((count, contact) => (contact.kind === "phone" ? count + 1 : count), 0);
  const primaryKey = primaryPhone ? contactKey("phone", primaryPhone) : "";

  const bestIndex = primaryKey && phoneCount >= 2
    ? contacts.findIndex(contact => contact.kind === "phone" && contactKey("phone", contact.value) === primaryKey)
    : -1;

  if (bestIndex < 0) return { contacts, bestPhoneKey: null };

  return {
    contacts: [contacts[bestIndex], ...contacts.slice(0, bestIndex), ...contacts.slice(bestIndex + 1)],
    bestPhoneKey: primaryKey,
  };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Provider line types in plain words. Unknown types ("OtherPhone") show nothing.
const LINE_TYPES = new Map([["mobile", "Mobile"], ["landline", "Landline"], ["residential", "Landline"], ["voip", "VoIP"]]);

/** "Mobile · seen Sep 2026": the line type and when the provider last saw it. */
export function savedPhoneNote(phone: SavedContactPhone): string {
  const type = LINE_TYPES.get((phone.type || "").toLowerCase());
  const seen = /^(\d{4})-(\d{2})/.exec(phone.last_seen || "");
  const month = seen ? MONTHS[Number(seen[2]) - 1] : undefined;

  return [type, seen && month ? `seen ${month} ${seen[1]}` : null]
    .flatMap(part => (part ? [part] : []))
    .join(" · ");
}

/** Notes for a lookup's phones, keyed by contactKey. */
export function savedPhoneNotes(phones: SavedContactPhone[] | undefined): Map<string, string> {
  return new Map((phones || []).flatMap(phone => {
    const note = savedPhoneNote(phone);

    return note ? [[contactKey("phone", phone.number), note] as const] : [];
  }));
}

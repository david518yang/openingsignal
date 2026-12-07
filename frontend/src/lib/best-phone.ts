import { contactKey } from "@/lib/contact-attribution";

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

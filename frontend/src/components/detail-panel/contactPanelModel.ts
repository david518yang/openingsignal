import { attributeContacts, type ContactSource } from "@/lib/contact-attribution";
import { contactRolePresentation, contactRoleQualification, contactSourceLabel, plainContactSource, sourceWord } from "@/lib/contact-presentation";
import { contactLineParts, type ContactLineParts } from "@/lib/contact-type";
import {
  contactFrom,
  contactRoleLabel,
  isOwnerRoleClass,
  isUncertainRole,
  readContactRole,
  type ContactFrom,
  type ContactRole,
  type ContactRoleClass,
} from "@/lib/contact-roles";
import { getContactCardPresentation } from "@/lib/contact-card-presentation";
import { collectHeldPersonContacts, isOrganizationContact } from "@/lib/person-contacts";
import { formatPhoneForDisplay, formatPhoneForTel, type Person } from "./helpers";

/**
 * Pure presentation rules for the Contacts section. DetailPanelContacts renders
 * these; `describeContactPanel` composes them the same way for tests and for
 * replaying real rows without React.
 */

export interface PersonRoleDisplay {
  /** "Owner", "Permit applicant", "Landlord", or the source's own role text. */
  label: string;
  /** Not the owner: shown in amber and grouped after owners. */
  external: boolean;
  note: string;
  /** The source's own words when they differ from the label ("Owner on the permit"). */
  listedAs: string | null;
  roleClass: ContactRoleClass | null;
}

const NON_OWNER_NOTES: Partial<Record<ContactRoleClass, string>> = {
  registered_agent: "Files for the company; not the owner",
  filer: "Signed or submitted a filing; not the owner",
  applicant: "Submitted the permit; may be an architect or expediter, not the owner",
  expediter: "Files permits for many businesses; not the owner",
  architect: "Designed or filed the project; not the owner",
  contractor: "Builds the project; not the owner",
  landlord: "Owns the property, not the restaurant",
  realtor: "Brokered the space; not the owner",
  prior_tenant: "Named on another business's record at this address",
};

/** Who a person is, from the backend role class when stored, else from the stored role text. */
export function personRoleDisplay(person: Person): PersonRoleDisplay {
  const roleTexts = [...(person.roles || []), person.role || ""];
  const legacy = contactRolePresentation(roleTexts, person);
  const qualification = contactRoleQualification(roleTexts, person);
  const role = readContactRole(person);
  // A reviewed owner/founder is the owner even when the backend held the class
  // back as scope-limited (a brand founder); show the source's own role words.
  if ((!role || role.roleClass === "unknown") && qualification.reviewedOwner) {
    return { label: legacy.label, external: false, note: "", listedAs: null, roleClass: "owner" };
  }
  // No class, or one the backend could not settle: the source's own role words,
  // no hedge. An ownership word the evidence does not back is what the source listed.
  if (!role || role.roleClass === "unknown") {
    const listedOnly = qualification.qualified && !legacy.external && /\b(owner|founder|operator|proprietor|partner)\b/i.test(legacy.label);
    return { label: listedOnly ? "" : legacy.label, external: legacy.external, note: legacy.external ? legacy.note : qualification.displayNote,
      listedAs: listedOnly ? legacy.label : null, roleClass: role ? "unknown" : null };
  }
  // The generic applicant class also covers liquor filings. A cited ABC
  // record does not say this person submitted a building permit.
  let liquorApplicant = false;
  try {
    liquorApplicant = role.roleClass === "applicant"
      && /(^|\.)abc\.ca\.gov$/i.test(new URL(role.provenance?.url || "").hostname);
  } catch { /* retain the recorded class */ }
  const classLabel = liquorApplicant ? "Filing contact" : contactRoleLabel(role);
  const label = classLabel + (isUncertainRole(role) ? " (unconfirmed)" : "");
  // The backend writes its own label into an empty `role`; that is not the source's wording.
  // Source words that only restate the class ("Founder · Owner" for Owner) are not repeated.
  const sourceWords = person.role_filled?.includes("role") ? "" : legacy.label;
  const classWord = contactRoleLabel(role).toLowerCase();
  const listedAs = sourceWords && !sourceWords.toLowerCase().split(/\s*·\s*/).includes(classWord) ? sourceWords : null;
  const owner = isOwnerRoleClass(role.roleClass);
  const external = !owner && role.roleClass !== "press_mention";
  const note = external
    ? (liquorApplicant
      ? "Named in the liquor-licence application; ownership not confirmed"
      : NON_OWNER_NOTES[role.roleClass] ?? "Not the owner")
    : role.roleClass === "press_mention"
      ? "Named in an article; role not stated"
      // The class already says owner / principal; only a stated limit on the
      // role (historical, brand-level) still needs saying.
      : qualification.displayNote;
  return { label, external, note, listedAs, roleClass: role.roleClass };
}

/** "from: <source>" for a person: the stored provenance, null for rows without it. */
export function personFrom(person: Person): ContactFrom | null {
  const role = readContactRole(person);
  if (!role?.provenance) return null;
  const linked = (person.attribution_sources || []).find(source => source.url);
  return contactFrom(role.provenance, linked ? { label: contactSourceLabel(linked), url: linked.url } : null);
}

/** Paid Enrich: never on organizations, held people, or clear non-owners (the card's rule). */
export function personMayEnrich(person: Person): boolean {
  return getContactCardPresentation(person).mayEnrich;
}

/**
 * A phone or email that no named person owns. These render as contact rows with
 * the value where a name would sit.
 */
export interface BusinessLine {
  key: string;
  value: string;
  href: string;
  kind: "phone" | "email";
  names: string[];
  companies?: string[];
  roles: string[];
  sources: ContactSource[];
  origins?: string[];
  contactTypes?: string[];
  contactRole?: ContactRole;
}

export function getBusinessLines(restaurant: { phone_numbers?: unknown; emails?: unknown; evidence?: unknown }): BusinessLine[] {
  return attributeContacts(restaurant).flatMap(contact => {
    const value = contact.kind === "phone"
      ? formatPhoneForDisplay(contact.value) || contact.value : contact.value;
    const phone = contact.kind === "phone" ? formatPhoneForTel(contact.value) : null;
    if (contact.kind === "phone" && !phone) return [];
    return [{...contact, key: `${contact.kind}-${contact.value}`, value,
      href: contact.kind === "phone" ? `tel:${phone}` : `mailto:${contact.value}`}];
  });
}

export interface LineDisplay {
  parts: ContactLineParts;
  /** Belongs under "Project & filing contacts", not with the business's own lines. */
  external: boolean;
  note: string;
  from: ContactFrom | null;
}

export function businessLineDisplay(line: BusinessLine, context: { website?: string | string[] | null; ownerNames: string[] }): LineDisplay {
  const parts = contactLineParts({ ...line, ownerNames: context.ownerNames, website: context.website });
  const role = line.contactRole;
  if (role) {
    const external = !isOwnerRoleClass(role.roleClass) && !["business_line", "unknown"].includes(role.roleClass);
    return {
      parts,
      external,
      note: external ? NON_OWNER_NOTES[role.roleClass] ?? "Not the owner's line"
        : "",
      from: parts.source ? { label: sourceWord(String(parts.source), parts.sourceUrl), url: parts.sourceUrl ?? null } : null,
    };
  }
  const legacy = contactRolePresentation(line.roles);
  return {
    parts,
    external: legacy.external,
    note: legacy.external ? legacy.note : "",
    from: parts.source ? { label: sourceWord(String(parts.source), parts.sourceUrl), url: parts.sourceUrl ?? null } : null,
  };
}

export interface HeldPersonRow {
  name: string;
  isOrganization: boolean;
  role: PersonRoleDisplay;
  from: ContactFrom | null;
  /**
   * A third party on the record (architect, expediter, consultant, landlord,
   * agent service). These stay in the collapsed section. Everyone else the
   * backend held (an officer, a person who is the registered agent) is a
   * relevant person and is listed with the other contacts.
   */
  thirdParty: boolean;
}

/** Where an unlabelled (pre-backend-label) person came from, in the panel's plain source words. */
function recordedPersonSource(person: Person): ContactFrom | null {
  const sources = person.attribution_sources || [];
  const label = plainContactSource(sources, [person.source_type || "", ...(person.contact_sources || []), ...(person.sources || [])].filter(Boolean));
  if (!label) return null;
  const url = sources.find(source => source.url)?.url ?? null;
  return { label: sourceWord(label, url), url };
}

const THIRD_PARTY_CLASSES = new Set<ContactRoleClass>(["expediter", "architect", "contractor", "landlord", "realtor", "prior_tenant"]);
/** Filing-side classes: a person here is often the owner; an organization is an agent service. */
const FILING_CLASSES = new Set<ContactRoleClass>(["registered_agent", "filer", "applicant"]);
const THIRD_PARTY_WORDS = /\b(consult\w*|expedit\w*|architect\w*|engineer\w*|contractor|attorney|lawyer|law (firm|office)|accountant|cpa|broker\w*|realtor|landlord|property manag\w*|designer|permit services?)\b/i;

function isThirdParty(person: Person, role: PersonRoleDisplay, isOrganization: boolean): boolean {
  if (role.roleClass && THIRD_PARTY_CLASSES.has(role.roleClass)) return true;
  if (isOrganization && role.roleClass && FILING_CLASSES.has(role.roleClass)) return true;
  return THIRD_PARTY_WORDS.test([...(person.roles || []), person.role || ""].join(" · "));
}

/**
 * People the backend held from outreach. Third parties keep the "not the owner"
 * wording; filing people show their listed role with no hedge.
 */
export function heldPeopleRows(restaurant: { held_people?: unknown; people?: unknown }, outreachPeople: Person[]): HeldPersonRow[] {
  // The detail API sends `held_people` already normalized; a raw row carries them in `people`.
  const held = (Array.isArray(restaurant.held_people)
    ? restaurant.held_people as Person[]
    : collectHeldPersonContacts({ people: restaurant.people }) as Person[]);
  const shown = new Set(outreachPeople.map(person => person.name.trim().toLowerCase()));
  return held
    .filter(person => person?.name && !shown.has(person.name.trim().toLowerCase()))
    .map(person => {
      const role = personRoleDisplay(person);
      const isOrganization = isOrganizationContact(person);
      const thirdParty = isThirdParty(person, role, isOrganization);
      const from = personFrom(person) ?? recordedPersonSource(person);
      if (thirdParty) {
        return { name: person.name, isOrganization, from, thirdParty,
          role: role.external ? role : { ...role, external: true, note: role.note || "Not the owner" } };
      }
      // A held "Owner" class may be a stale or other-business owner, so the
      // ownership word shows as what the record listed, not as a settled label.
      const ownerClass = role.roleClass === "owner" || role.roleClass === "operator";
      const shown = ownerClass
        ? { label: "", listedAs: role.listedAs ?? (role.label || null) }
        // No class label: the record's own role words ("Chief Executive Officer · Agent") lead.
        : { label: role.label || role.listedAs || "", listedAs: role.label ? role.listedAs : null };
      return { name: person.name, isOrganization, from, thirdParty,
        role: { ...role, ...shown, external: false, note: "" } };
    });
}

/** Plain description of the Contacts section for one lead (tests and real-row replays). */
export function describeContactPanel(restaurant: {
  people?: unknown; held_people?: unknown; phone_numbers?: unknown; emails?: unknown; evidence?: unknown;
}, allPeople: Person[], context: { website?: string | string[] | null; ownerNames?: string[] } = {}) {
  const ownerNames = context.ownerNames ?? [];
  const lines = getBusinessLines(restaurant).map(line => {
    const display = businessLineDisplay(line, { website: context.website, ownerNames });
    return { kind: line.kind, value: line.value, names: line.names, title: display.parts.title,
      from: display.from, group: display.external ? "project_and_filing" as const : "business" as const };
  });
  return {
    people: allPeople.map(person => {
      const role = personRoleDisplay(person);
      return { name: person.name, label: role.label, listedAs: role.listedAs, note: role.note,
        external: role.external, from: personFrom(person), mayEnrich: personMayEnrich(person) };
    }),
    heldPeople: heldPeopleRows(restaurant, allPeople).map(row => ({
      name: row.name, label: row.role.label, listedAs: row.role.listedAs, note: row.role.note, from: row.from,
      thirdParty: row.thirdParty,
    })),
    lines,
  };
}

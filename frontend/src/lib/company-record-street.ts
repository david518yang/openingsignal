import { isLeadStreetAddress } from "@/components/detail-panel/evidenceCardText";
import { baseSource, bucketForSource } from "@/components/detail-panel/evidenceSourceBuckets";
import { ANY_STREET, PLACE_FIELD } from "@/lib/home-lead-street";
import type { Json, JsonObject } from "@/lib/public-lead";

/**
 * A company filing often names a private home: the principal, mailing, agent or
 * officer address. This takes such a street out before the lead leaves the
 * server. A street stays only when it is the lead's own door; of any other
 * address the city and state stay. Names, numbers and statuses stay.
 */

/** Fields that hold a company filing, or a person taken from one, inside any saved record. */
const COMPANY_FIELDS = new Set([
  "agent", "businessentity", "businessfilings", "casos", "contacts", "fbnfiling", "filingagent", "heldpeople",
  "mailingaddress", "officers", "owner", "owners", "people", "peoplefromdocuments", "principal", "principaladdress",
  "principals", "registeredagent", "sosprincipaladdress",
]);

/** Fields that only say where a street is, so they go when it goes. */
const PIN_FIELD = /^(?:zip(?:_?code)?|postal_?code|lat|lon|lng|long|latitude|longitude)$/i;

/** "418 Alder Street LLC" is a company, not a place. */
const COMPANY_NAME_NEXT = /^[\s,]*(?:llc|l\.l\.c|inc|corp|lp|llp|ltd|co)\b/i;

/** In a line that names an agent: a street in any letter case, or the part after a comma that starts with a number. */
const AGENT_STREET = new RegExp(String.raw`${ANY_STREET.source}|(?<=[,\n]\s*)\d+\s+[a-z][^,\n]*`, "gi");

const STATE_ZIP = /\b([A-Z]{2})\s+\d{5}(?:\s*-\s*\d{4})?\b/g;

const CUT_TEXT = "a company address";

const isObject = (value: Json): value is JsonObject =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isEmail = (text: string): boolean => /^\S+@\S+$/.test(text.trim());

/** The franchise tax roll is Texas's company register; its bucket is the business licence. */
const isCompanyRegister = (source: string): boolean =>
  bucketForSource(baseSource(source)) === "business_entity" || /franchise.?tax/i.test(baseSource(source));

const isCompanyField = (name: string): boolean => COMPANY_FIELDS.has(name.toLowerCase().replace(/[^a-z0-9]/g, ""));

/** "418 Alder St, Springfield, IL 62704" → "Springfield, IL". Undefined when the text does not say it plainly. */
function cityAndState(address: string): string | undefined {
  const place = address.replace(ANY_STREET, "").replace(/[\s,]*(?:united states|usa?)\W*$/i, "").trim();
  const found = /(?:^|[,\n])\s*([a-z][a-z .'-]*?)?[\s,]*\b([a-z]{2})\W*(?:\d{5}[\s-]*(?:\d{4})?)?$/i.exec(place);

  if (!found) return undefined;
  const [, city, state] = found;

  return city ? `${city.trim()}, ${state.toUpperCase()}` : state.toUpperCase();
}

/** A place field with no number holds a city or a yes/no word, not a street. */
const namesStreet = (text: string): boolean => /\d/.test(text) && !isEmail(text);

function withoutForeignStreet(text: string, door: string | null, streets: RegExp): string {
  if (/^\s*https?:\/\//i.test(text)) return text;

  const kept = text.replace(streets, (street, offset: number) =>
    isLeadStreetAddress(street, door) || COMPANY_NAME_NEXT.test(text.slice(offset + street.length)) ? street : CUT_TEXT
  );

  return kept === text ? text : kept.replace(STATE_ZIP, "$1");
}

function cleanText(name: string, text: string, door: string | null, isRegister: boolean): string | undefined {
  if (PLACE_FIELD.test(name)) {
    return namesStreet(text) && !isLeadStreetAddress(text, door) ? cityAndState(text) : text;
  }

  if (isCompanyField(name)) return withoutForeignStreet(text, door, AGENT_STREET);

  // An article's words about a person are a quote and stay as they are.
  return isRegister ? withoutForeignStreet(text, door, ANY_STREET) : text;
}

/** A company record without the streets that are not the lead's own door. */
function cleanRecord(value: Json, door: string | null, isRegister: boolean, name = ""): Json {
  if (typeof value === "string") return cleanText(name, value, door, isRegister);

  if (Array.isArray(value)) {
    return value.flatMap((item) => {
      const kept = cleanRecord(item, door, isRegister, name);

      return kept === undefined ? [] : [kept];
    });
  }

  if (!isObject(value)) return value;

  const fromRegister = isRegister || (typeof value.source === "string" && isCompanyRegister(value.source));

  const streets = Object.entries(value).flatMap(([field, child]) =>
    typeof child === "string" && PLACE_FIELD.test(field) && namesStreet(child) ? [child] : []
  );

  const placeIsCut = streets.length > 0 && !streets.some((street) => isLeadStreetAddress(street, door));

  return Object.fromEntries(
    Object.entries(value).flatMap(([field, child]) => {
      if (placeIsCut && PIN_FIELD.test(field)) return [];
      // `address: { raw: "418 Alder St, Springfield" }` is the address itself.
      const kept = cleanRecord(child, door, fromRegister, field === "raw" ? name : field);

      return kept === undefined ? [] : [[field, kept]];
    })
  );
}

/** Finds the company records at any depth and cleans them; everything else stays as it is. */
function cleanCompanyFields(value: Json, door: string | null): Json {
  if (Array.isArray(value)) return value.map((item) => cleanCompanyFields(item, door));

  if (!isObject(value)) return value;

  return Object.fromEntries(
    Object.entries(value).flatMap(([name, child]) => {
      const kept = isCompanyField(name) ? cleanRecord(child, door, false, name) : cleanCompanyFields(child, door);

      return kept === undefined ? [] : [[name, kept]];
    })
  );
}

/** `lead` with only its own door left in its company records. */
export function withoutCompanyStreets(lead: JsonObject): JsonObject {
  const door = typeof lead.address === "string" ? lead.address : null;

  return Object.fromEntries(
    Object.entries(lead).map(([column, value]) => {
      if (column === "evidence" && isObject(value)) {
        return [
          column,
          Object.fromEntries(
            Object.entries(value).map(([source, record]) => [
              source,
              isCompanyRegister(source) ? cleanRecord(record, door, true) : cleanCompanyFields(record, door),
            ])
          ),
        ];
      }

      return [column, isCompanyField(column) ? cleanRecord(value, door, false, column) : value];
    })
  );
}

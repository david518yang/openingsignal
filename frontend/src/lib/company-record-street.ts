import { isLeadStreetAddress } from "@/components/detail-panel/evidenceCardText";
import { baseSource, bucketForSource, type EvidenceBucket } from "@/components/detail-panel/evidenceSourceBuckets";
import { ANY_STREET, PLACE_FIELD } from "@/lib/home-lead-street";
import type { Json, JsonObject } from "@/lib/public-lead";

/**
 * A company filing, a licence or a tax row often names a private home: the
 * principal, mailing, agent or officer address, or the place an applicant
 * wrote down. This takes such a street out before the lead leaves the server. A street stays only when it is the lead's own door; of any other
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

const STREET_WORDS =
  "street|st|avenue|ave|av|boulevard|blvd|road|rd|drive|dr|lane|ln|court|ct|circle|cir|way|place|pl|terrace|ter|parkway|pkwy|highway|hwy|crossing|xing|trail|trl|" +
  "loop|trace|trce|ridge|rdg|hollow|holw|path|run|row|walk|square|plaza|plz|pike|point|cove|cv|bend|crest|view|vista|glen|grove|alley|aly|pass|commons|landing|manor|knoll|mews|spur|turnpike|broadway";

/** Words of a sentence: a number before them counts something. */
const NOT_IN_STREET =
  "(?:in|on|at|of|to|by|for|from|and|or|with|the|a|an|is|are|was|were|this|that|day|days|month|months|year|years|hour|hours|seat|seats|sq|square|foot|feet|ft|new|owner|owners|trucks?|units?)";

const UNIT_NEXT = String.raw`(?:,?\s*(?:(?:apt|unit|suite|ste)\b\.?\s*#?\s*[\w-]+|#\s*[\w-]+))?`;

/** In a line that names an agent: a street in any letter case, or the part after a comma that starts with a number. */
const AGENT_STREET = new RegExp(String.raw`${ANY_STREET.source}|(?<=[,\n]\s*)\d+\s+[a-z][^,\n]*`, "gi");

/**
 * A street in the text of a filing, in any letter case and with the rarer street words: "742 evergreen trace",
 * "53 Avenida Descanso". Not "2 trucks in place" or "2,400 square feet".
 */
const FILED_STREET = new RegExp(
  String.raw`(?<![\d,.$#-])\b\d{1,6}[a-z]?\s+(?:(?!${NOT_IN_STREET}\b)[a-z0-9][\w.'-]*\s+){1,3}?(?:${STREET_WORDS})\b(?!\s+(?:feet|foot|ft))\.?${UNIT_NEXT}|` +
    String.raw`(?<![\d,.$#-])\b\d{1,6}\s+(?:avenida|calle|camino|paseo|via|rue|el camino|county road|state route|us highway)\s+[\w'-]+${UNIT_NEXT}`,
  "gi"
);

const STATE_ZIP = /\b([A-Z]{2})\s+\d{5}(?:\s*-\s*\d{4})?\b/g;

const CUT_TEXT = "a company address";

const isObject = (value: Json): value is JsonObject =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isEmail = (text: string): boolean => /^\S+@\S+$/.test(text.trim());

/** Company registers, liquor and business licences, and the tax rolls, which share the business licence's bucket. */
const FILING_BUCKETS: ReadonlySet<EvidenceBucket> = new Set<EvidenceBucket>(["business_entity", "alcohol_license", "business_license"]);

/** Company directories and registers whose name says no bucket: "bizapedia", "CA SOS", "ny_dos_active_corporations". */
const REGISTER_NAME =
  /bizapedia|open.?corporates|corporation.?wiki|bisprofiles|b2bhint|corporations?\b|corporate|(?:^|[^a-z])(?:sos|fbn|dos)(?:[^a-z]|$)|operator.?(?:identity|ownership)|entity.?research|bacp.?licen[cs]e/i;

const isCompanyRegister = (source: string): boolean =>
  FILING_BUCKETS.has(bucketForSource(baseSource(source))) || REGISTER_NAME.test(baseSource(source).replace(/_/g, " "));

/** A field of a filing that holds an address. */
const isPlace = (name: string): boolean => PLACE_FIELD.test(name) || /(?:^|_)(?:locations?|premises?)$/i.test(name);

/** `address: { raw: "418 Alder St, Springfield" }` is the address itself, whatever the key inside is called. */
const ADDRESS_TEXT = /^(?:raw|text|value|display|formatted|full|line_?1)$/i;

/** A name can look like a street: "5 Points Loop Cafe". */
const NAME_FIELD = /name|dba|title|licen[cs]e_?type/i;

/** Words that many streets share, so they do not say that two streets are one. */
const COMMON_STREET_WORD =
  /^(?:[nsew]|[ns][ew]|north|south|east|west|street|st|avenue|ave|av|boulevard|blvd|road|rd|drive|dr|lane|ln|court|ct|circle|cir|way|place|pl|terrace|ter|parkway|pkwy|highway|hwy|crossing|xing|trail|trl|loop|us|nd|th|the|of)$/;

const NUMBER_WORDS = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth"];

const UNIT_ON = /(?:[,\n]|#|\b(?:apt|unit|suites?|ste|floor|fl|bldg|building|space|spc)\b)[\s\S]*$/i;

/** One spelling for a street word: "Third", "3rd" and "03" are 3. */
function streetWord(word: string): string {
  const place = NUMBER_WORDS.indexOf(word);

  return place >= 0 ? String(place + 1) : word.replace(/^0+(?=\d)/, "");
}

/** House number and the words that name the street: "12680 W US Highway 290 Ste 110" → 12680, {290}. */
function doorWords(address: string): { house: string; words: Set<string> } | null {
  const [, house, street] = /^\s*(\d+)(?:\s*-\s*\d+)?[a-z]?\b[\s-]*([\s\S]*)$/i.exec(address) ?? [];

  if (!house || !street) return null;
  const words = street.toLowerCase().replace(UNIT_ON, "").match(/\d+|[a-z]{2,}/g) ?? [];

  return { house, words: new Set(words.flatMap((word) => COMMON_STREET_WORD.test(word) ? [] : [streetWord(word)])) };
}

/** The lead's own door, also when a filing spells it another way: "12680 US-290" is "12680 W US Highway 290". */
function isOwnDoor(address: string, door: string | null): boolean {
  if (isLeadStreetAddress(address, door)) return true;
  const written = doorWords(address);
  const own = door ? doorWords(door) : null;

  return Boolean(written && own && written.house === own.house && Array.from(written.words).some((word) => own.words.has(word)));
}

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
    isOwnDoor(street, door) || COMPANY_NAME_NEXT.test(text.slice(offset + street.length)) ? street : CUT_TEXT
  );

  return kept === text ? text : kept.replace(STATE_ZIP, "$1");
}

function cleanText(name: string, text: string, door: string | null, isRegister: boolean): string | undefined {
  if (isPlace(name)) {
    return namesStreet(text) && !isOwnDoor(text, door) ? cityAndState(text) : text;
  }

  if (isCompanyField(name)) return withoutForeignStreet(text, door, AGENT_STREET);

  // An article's words about a person are a quote and stay as they are.
  if (!isRegister) return text;
  const kept = withoutForeignStreet(text, door, ANY_STREET);

  return NAME_FIELD.test(name) ? kept : withoutForeignStreet(kept, door, FILED_STREET);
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

  const nameOf = (field: string): string => isPlace(name) && ADDRESS_TEXT.test(field) ? name : field;

  const streets = Object.entries(value).flatMap(([field, child]) =>
    typeof child === "string" && isPlace(nameOf(field)) && namesStreet(child) ? [child] : []
  );

  const placeIsCut = streets.length > 0 && !streets.some((street) => isOwnDoor(street, door));

  return Object.fromEntries(
    Object.entries(value).flatMap(([field, child]) => {
      if (placeIsCut && PIN_FIELD.test(field)) return [];
      const kept = cleanRecord(child, door, fromRegister, nameOf(field));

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

      if (column === "alcohol_license_details") return [column, cleanRecord(value, door, true)];

      return [column, isCompanyField(column) ? cleanRecord(value, door, false, column) : value];
    })
  );
}

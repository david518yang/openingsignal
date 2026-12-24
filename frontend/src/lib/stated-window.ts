/**
 * Does a stored quote itself name the opening window that we show, and whose date is it?
 *
 * The backend keeps the source's words next to a window (`opening_window_quote`)
 * and how it read them (`opening_window_basis`). A quote that names the time is a
 * source's statement. "Coming soon" beside March 2027 is not: that month is ours.
 * Some sites, our own notes and the tax and building forms name a date that nobody
 * announced: somebody worked it out, or an applicant typed it. That stays an estimate.
 * Runs on the server only, because a quote can hold a private name or address.
 */

export interface QuotedWindow {
  quote: string;
  basis: string;
  start: string | null;
  end: string | null;
  /** The day of the source page (`opening_window_source_date`). */
  pageDay?: string | null;
}

/** Who stands behind a window that its quote names. */
export type StatedWindow = "source" | "estimate";

/** Months as year * 12 + month, January = 0, both ends included. */
type Span = readonly [from: number, to: number];

const STATED_BASIS = /^(?:stated_\w+|lead_ops_quote)$/;

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

const MONTH = String.raw`(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b\.?`;

/** Not every 20xx: "at 2000 Chapel View Blvd" is a street number. */
const YEAR_NUMBER = String.raw`20(?:2[5-9]|3\d)`;

const YEAR = String.raw`(?:,?\s*(?:of\s+|in\s+)?(${YEAR_NUMBER})\b)?`;

/** Month numbers in one year; winter runs on into the next. */
const PARTS = new Map<string, Span>([
  ["spring", [2, 4]], ["summer", [5, 7]], ["fall", [8, 10]], ["autumn", [8, 10]], ["winter", [11, 13]],
  ["1", [0, 2]], ["2", [3, 5]], ["3", [6, 8]], ["4", [9, 11]],
  ["first", [0, 2]], ["second", [3, 5]], ["third", [6, 8]], ["fourth", [9, 11]],
  ["first half", [0, 5]], ["second half", [6, 11]],
  ["early", [0, 3]], ["beginning", [0, 3]], ["start", [0, 3]], ["mid", [4, 7]], ["middle", [4, 7]],
  ["late", [8, 11]], ["later", [8, 11]], ["latter part", [8, 11]], ["end", [9, 11]],
]);

const PART_PATTERNS = [
  String.raw`\b(spring|summer|fall|autumn|winter)\b${YEAR}`,
  String.raw`\bq([1-4])\b${YEAR}`,
  String.raw`\b(first|second|third|fourth)[ -]quarter\b${YEAR}`,
  String.raw`\b(first half|second half)\b${YEAR}`,
  String.raw`\b(early|beginning|start|mid|middle|later?|latter part|end)[ -]*(?:of |in )?(?:(?:the|this|next) )?(?:new )?(?:year\b|(${YEAR_NUMBER})\b)`,
].map((pattern) => new RegExp(pattern, "gi"));

/** "may" and "march" are also verbs: without a year they need a time word before them. */
const VERB_MONTH = /^(?:may|mar(?:ch)?)$/i;

const TIME_WORD_BEFORE = /(?:\b(?:in|by|this|next|early|mid|late|of|for|or|and|to|until|through|around|a|an)|[-–—/])[\s-]*$/i;

/** The end of building work or the start of rent is not an opening day. */
const BUILDING_WORK = /\b(?:complet\w*|finish\w*|construction|renovations?|build-?out|rent)\b/i;

/** Words that hold "open" or "coming" but give no opening time. */
const NO_OPENING_TIME = /\b(?:no|not)\b[^.,;]*\bopen\w*|\bcoming soon\b/gi;

/** "Listed as coming soon in December 2026" gives the day that someone looked. */
const LOOK_DATE = String.raw`(?:(?:early|mid|late)[- ])?(?:${MONTH}(?:\s+\d{1,2}(?:st|nd|rd|th)?\b)?(?:,?\s*${YEAR_NUMBER}\b)?|${YEAR_NUMBER}\b)`;

const LOOK_DAY = new RegExp(
  String.raw`\b(?:(?:listed|seen|checked)\b(?:(?!open|debut|launch|coming|expected)[^.,;\d])*?\b(?:in|on)|as of)\s+${LOOK_DATE}`,
  "gi"
);

/** "This spring, the Park Board selected them to open a restaurant" dates the choice, not the opening. */
const PAST_EVENT = /\b(?:this|last) (?:spring|summer|fall|autumn|winter),[^.;]*?\b(?:selected|chose|approved|signed|filed|announced)\b/gi;

/**
 * A site belongs here when its pages give a date that the site worked out from filings or
 * building work, or that an applicant typed on a state form. A site that names the
 * operator or the press behind its date (whatsopening.com) does not.
 */
const ESTIMATE_HOSTS = [
  "bloomfinch.com", "celinawatch.com", "comingsoonproject.com", "mypermitleads.com",
  "pourwire.com", "sunshinefilings.com", "texas.gov", "texasnewopenings.com", "zabalist.com",
];

/** A raw data file holds typed or computed fields, not a statement of an opening. */
const DATA_FILE = /^https?:\/\/data\.|\.(?:csv|json)(?:[?#]|$)/i;

/** A search redirect that dies after some days: no page that a customer can check. */
const REDIRECT_HOST = "vertexaisearch.cloud.google.com";

const WINDOW_WORD = String.raw`(?:${MONTH}|${YEAR_NUMBER}|q[1-4]|spring|summer|fall|autumn|winter|early|mid|late|to|or|[\s\d.,–—-])`;

/** "Jan–Mar 2027 (estimated)" is our own note, and a permit-based estimate is nobody's plan. */
const OWN_ESTIMATE = new RegExp(String.raw`^${WINDOW_WORD}+\(estimated\)\s*$|\bpermit-based estimate\b`, "i");

/** A form field, such as `commence_date: 2027-01-01`, or the first day of sales on a tax permit. */
const FORM_DATE = /\b[a-z]+(?:_[a-z]+)+\s*:|\bfirst[ -]sales\b|\bfirst day of sales\b/i;

const OPENING_WORD = /open|debut|coming|launch|arriv|welcom|first_sales/i;

/**
 * A quote of only "Autumn, 2027" does not say what happens then, so the date is not the source's statement.
 * Words of plans and arrival count too: "expected in April 2027", "coming to Bellingham in spring".
 */
const SPEAKS_OF_OPENING =
  /\b(?:(?:re-?)?open(?:s|ed|ing|ings)?|comes?|coming|doors|projected|ready|slated|moves?|moving|expand(?:s|ing)?|(?:debut|launch|target|expect|plan|aim|hop|welcom|arriv|schedul|anticipat|join|bring|unveil)(?:e|s|es|ed|ned|ing|ning|efully)?|set (?:to|for))\b/i;

/** A row of a filings list ("Plan Review ... Status: In process") tells the state of a permit, never an opening. */
const FILINGS_TABLE =
  /\bplan review\b|\bstatus\s*:\s*(?:in process|in review|under review|issued|pending|approved|active|submitted)\b|\bpermit (?:no|number|type|status)\b/i;

const RELATIVE_TIME = /\b(?:weeks?|months?|year|spring|summer|fall|autumn|winter)\b/i;

function monthIndex(day: string | null): number | null {
  const match = /^(20\d\d)-(\d\d)/.exec(day ?? "");

  return match ? Number(match[1]) * 12 + Number(match[2]) - 1 : null;
}

/** A time without a year can be in any year that the quote or the window allows. */
function placeInYears(part: Span, year: string | undefined, openYears: readonly number[]): Span[] {
  const years = year ? [Number(year)] : openYears;
  // Sources call January 2027 both "winter 2026" and "winter 2027".
  const shifts = part[1] > 11 && year ? [0, -12] : [0];

  return years.flatMap((value) =>
    shifts.map((shift): Span => [value * 12 + part[0] + shift, value * 12 + part[1] + shift])
  );
}

function namedSpans(quote: string, openYears: readonly number[]): Span[] {
  const spans: Span[] = [];

  for (const [, year, month] of Array.from(quote.matchAll(/\b(20\d\d)-(0[1-9]|1[0-2])(?:-\d\d)?\b/g))) {
    spans.push(...placeInYears([Number(month) - 1, Number(month) - 1], year, openYears));
  }

  for (const [, month, year] of Array.from(quote.matchAll(/\b(1[0-2]|0?[1-9])\/[0-3]?\d\/(?:20)?(\d\d)\b/g))) {
    spans.push(...placeInYears([Number(month) - 1, Number(month) - 1], `20${year}`, openYears));
  }

  const months = new RegExp(String.raw`\b${MONTH}(?:\s+\d{1,2}(?:st|nd|rd|th)?\b)?${YEAR}`, "gi");

  for (const match of Array.from(quote.matchAll(months))) {
    const [, name, year] = match;

    if (!year && VERB_MONTH.test(name) && !TIME_WORD_BEFORE.test(quote.slice(0, match.index))) continue;
    const month = MONTHS.indexOf(name.slice(0, 3).toLowerCase());
    spans.push(...placeInYears([month, month], year, openYears));
  }

  for (const pattern of PART_PATTERNS) {
    for (const [, name, year] of Array.from(quote.matchAll(pattern))) {
      const part = PARTS.get(name.toLowerCase());

      if (part) spans.push(...placeInYears(part, year, openYears));
    }
  }

  return spans;
}

const WHOLE_YEAR_MONTHS = 10;

const YEAR_IN_QUOTE = new RegExp(String.raw`\b${YEAR_NUMBER}\b|\b\d{1,2}/\d{1,2}/\d\d\b`);

/** "This fall" or "in January" beside a page of October: nobody means a time further ahead. */
const MONTHS_AHEAD = 6;

/**
 * A quote without a year gets its year from the day of its page. "This fall" on a page of
 * 14 December 2026 was stored as fall 2027 (Fiesta Bonita): that year is ours, not the source's.
 */
function followsFromPageDay(quote: string, from: number, pageDay: string | null | undefined): boolean {
  const page = monthIndex(pageDay ?? null);

  if (page === null) return false;
  const yearsAhead = Math.floor(from / 12) - Math.floor(page / 12);

  if (yearsAhead === 0 || (yearsAhead === 1 && /\bnext year\b/i.test(quote))) return true;

  return from > page && from - page <= MONTHS_AHEAD;
}

export function quoteStatesWindow({ quote, basis, start, end, pageDay }: QuotedWindow): boolean {
  const from = monthIndex(start ?? end);
  const to = monthIndex(end ?? start);

  if (!quote.trim() || !STATED_BASIS.test(basis) || from === null || to === null) return false;

  if (!YEAR_IN_QUOTE.test(quote) && !followsFromPageDay(quote, from, pageDay)) return false;

  const promise = quote.replace(NO_OPENING_TIME, "");

  if (BUILDING_WORK.test(quote) && !OPENING_WORD.test(promise)) return false;
  const words = promise.replace(LOOK_DAY, "").replace(PAST_EVENT, "");

  // The backend counted "in six weeks" from the source's own date, not from the day of a look.
  if (basis === "stated_relative") return words === promise && RELATIVE_TIME.test(quote);

  const windowYears = [Math.floor(from / 12), Math.floor(to / 12)];
  const quoteYears = Array.from(words.matchAll(new RegExp(String.raw`\b${YEAR_NUMBER}\b`, "g")), ([year]) => Number(year));

  // "Late December 2026 to mid-January" names only the first of its two years.
  const openYears = [windowYears[0] - 1, ...windowYears].filter(
    (year) => quoteYears.length === 0 || quoteYears.includes(year) || quoteYears.includes(year - 1)
  );

  const spans = namedSpans(words, openYears);
  // One month of slack: sources and the backend cut seasons at slightly different months.
  const names = (month: number) => spans.some(([first, last]) => month >= first - 1 && month <= last + 1);

  if (names(from) && names(to)) return true;

  // A bare "2027" or "next year" supports the whole year, never one month of it.
  const isWholeYear = windowYears[0] === windowYears[1] && to - from + 1 >= WHOLE_YEAR_MONTHS;

  return isWholeYear && (quoteYears.includes(windowYears[0]) || (quoteYears.length === 0 && /\bnext year\b/i.test(words)));
}

function hostOf(url: string): string | null {
  try {
    const { protocol, hostname } = new URL(url);

    return (protocol === "https:" || protocol === "http:") && hostname !== REDIRECT_HOST ? hostname : null;
  } catch {
    return null; // A source label is not a link.
  }
}

/** Without a public link the customer cannot check the source, so nothing is stated. */
export function statedWindow(window: QuotedWindow, sourceUrl: string): StatedWindow | null {
  const host = hostOf(sourceUrl);

  if (host === null || !quoteStatesWindow(window)) return null;

  const isEstimate =
    ESTIMATE_HOSTS.some((site) => host === site || host.endsWith(`.${site}`)) ||
    DATA_FILE.test(sourceUrl) ||
    !SPEAKS_OF_OPENING.test(window.quote) ||
    FILINGS_TABLE.test(window.quote) ||
    FORM_DATE.test(window.quote) ||
    OWN_ESTIMATE.test(window.quote);

  return isEstimate ? "estimate" : "source";
}

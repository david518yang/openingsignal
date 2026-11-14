/**
 * Real deals customers marked "won" in OpeningSignal's pipeline view.
 * Read from prod user_restaurant_pipeline + restaurant_evidence_prod on
 * 2026-11-14. Restaurant names, street numbers, rep names and contacts are
 * left out on purpose. "Won" is the date the rep marked it, not a contract date.
 * Before changing or adding one, re-check the dates in prod.
 */

export type DealEventKind = "record" | "lead" | "won" | "open";

export interface DealEvent {
  /** ISO date, or YYYY-MM when only the month is known. */
  date: string;
  kind: DealEventKind;
  text: string;
}

export interface WonDeal {
  id: string;
  /** Company whose rep marked the deal won. */
  vendor: "Toast" | "Square";
  concept: string;
  place: string;
  /** The record that first put this restaurant on the map. */
  firstSignal: string;
  events: DealEvent[];
  /** One line on why this deal is worth reading. */
  takeaway: string;
}

export const WON_DEALS: WonDeal[] = [
  {
    id: "la-mesa-ice-cream",
    vendor: "Toast",
    concept: "Ice cream shop, seventh location of a local chain",
    place: "La Mesa, CA",
    firstSignal: "County food facility plan check",
    events: [
      { date: "2026-05-04", kind: "record", text: "San Diego County opens a food facility plan check. Status: pending inspection." },
      { date: "2026-05-05", kind: "lead", text: "Lead added to OpeningSignal, pre-open." },
      { date: "2026-06-12", kind: "record", text: "Local press: new location, with a sister concept opening next door." },
      { date: "2026-10-21", kind: "won", text: "Marked won by a Toast rep. The same rep marked the sister concept won the same day." },
      { date: "2026-11-05", kind: "record", text: "Owner posts that permits are in and construction has started." },
    ],
    takeaway: "Two accounts from one plan check, closed while the space was still being built.",
  },
  {
    id: "burbank-cafe",
    vendor: "Toast",
    concept: "Café",
    place: "Burbank, CA",
    firstSignal: "California corporation filing",
    events: [
      { date: "2026-05-19", kind: "record", text: "Corporation registered with the California Secretary of State." },
      { date: "2026-08-17", kind: "lead", text: "Lead added to OpeningSignal, pre-open." },
      { date: "2026-08-20", kind: "record", text: "City of Burbank lists it under \"coming soon\" businesses." },
      { date: "2026-08-21", kind: "won", text: "Marked won by a Toast rep." },
      { date: "2026-08-28", kind: "record", text: "County health inspection." },
      { date: "2026-09-20", kind: "open", text: "Posts that it is open." },
    ],
    takeaway: "Four days from lead to won, a month before opening day.",
  },
  {
    id: "burbank-patisserie",
    vendor: "Toast",
    concept: "Patisserie from an executive pastry chef",
    place: "Burbank, CA",
    firstSignal: "Instagram \"coming soon\" profile",
    events: [
      { date: "2026-08-17", kind: "lead", text: "Lead added to OpeningSignal, pre-open." },
      { date: "2026-08-18", kind: "record", text: "Instagram bio reads \"coming soon\" and names the chef and the street." },
      { date: "2026-09-15", kind: "won", text: "Marked won by a Toast rep." },
      { date: "2026-09-28", kind: "record", text: "City of Burbank lists it under \"coming soon\". No date given." },
      { date: "2026-10", kind: "open", text: "Opens." },
    ],
    takeaway: "No permit, no liquor license. A social profile and a city list were enough.",
  },
  {
    id: "sherman-oaks-sushi",
    vendor: "Toast",
    concept: "Sushi restaurant",
    place: "Sherman Oaks, Los Angeles",
    firstSignal: "Building permit",
    events: [
      { date: "2023-09-14", kind: "record", text: "Operating company formed." },
      { date: "2026-02-17", kind: "lead", text: "Lead added to OpeningSignal, pre-open." },
      { date: "2026-03-18", kind: "record", text: "City building permit finaled at the Ventura Blvd space." },
      { date: "2026-03-23", kind: "won", text: "Marked won by a Toast rep." },
      { date: "2026-08", kind: "open", text: "Opens." },
    ],
    takeaway: "Won about four months before opening, right after the buildout permit closed.",
  },
  {
    id: "delray-beach-bar",
    vendor: "Square",
    concept: "Bar",
    place: "Delray Beach, FL",
    firstSignal: "Florida DBPR plan review",
    events: [
      { date: "2026-08-04", kind: "record", text: "Food service plan review filed with Florida DBPR. New application, in process." },
      { date: "2026-08-08", kind: "lead", text: "Lead added to OpeningSignal, with the applicant's email and phone from the filing." },
      { date: "2026-09-01", kind: "won", text: "Marked won by a Square rep." },
    ],
    takeaway: "The filing itself carried a direct contact. Won while the plan review was still in process.",
  },
  {
    id: "miami-burgers",
    vendor: "Square",
    concept: "Burger restaurant",
    place: "Miami, FL",
    firstSignal: "Florida DBPR plan review",
    events: [
      { date: "2026-07-31", kind: "record", text: "Food service plan review filed with Florida DBPR." },
      { date: "2026-08-04", kind: "lead", text: "Lead added to OpeningSignal, pre-open." },
      { date: "2026-09-04", kind: "won", text: "Marked won by a Square rep." },
    ],
    takeaway: "A month from plan review to won.",
  },
  {
    id: "jupiter-farm-cafe",
    vendor: "Square",
    concept: "Farm café in a former café space",
    place: "Jupiter, FL",
    firstSignal: "Florida DBPR plan review",
    events: [
      { date: "2026-08-25", kind: "record", text: "Food service plan review filed with Florida DBPR. In process." },
      { date: "2026-08-26", kind: "lead", text: "Lead added to OpeningSignal, pre-open." },
      { date: "2026-09-03", kind: "record", text: "Local press: coming soon to the former café space." },
      { date: "2026-09-14", kind: "won", text: "Marked won by a Square rep." },
    ],
    takeaway: "Won 20 days after the plan review was filed.",
  },
];

export function getDeal(id: string): WonDeal | undefined {
  return WON_DEALS.find((deal) => deal.id === id);
}

export function eventDate(deal: WonDeal, kind: DealEventKind): string | undefined {
  return deal.events.find((event) => event.kind === kind)?.date;
}

/** Whole days between two ISO dates (b - a). Month-only dates use the 15th. */
export function daysBetween(a: string, b: string): number {
  const toTime = (value: string) => Date.parse(value.length === 7 ? `${value}-15` : value);
  return Math.round((toTime(b) - toTime(a)) / 86_400_000);
}

/** Median days from "lead added" to "marked won" across the deals. */
export function medianDaysLeadToWon(): number {
  const days = WON_DEALS.map((deal) => daysBetween(eventDate(deal, "lead")!, eventDate(deal, "won")!)).sort((a, b) => a - b);
  return days[Math.floor(days.length / 2)];
}

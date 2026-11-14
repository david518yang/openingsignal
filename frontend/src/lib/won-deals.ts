/**
 * Real deals customers marked "won" in OpeningSignal's pipeline view.
 * Read from prod user_restaurant_pipeline + restaurant_evidence_prod on
 * 2026-11-14. Street numbers, rep names and contacts are left out on purpose.
 * "Won" is the date the rep marked it, not a contract date.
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
  /** Restaurant name as it appears on its own signage and socials. */
  name: string;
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
    name: "Stella Jean's Ice Cream",
    vendor: "Toast",
    concept: "Ice cream shop, seventh location of a local chain",
    place: "La Mesa, CA",
    firstSignal: "Health plan check",
    events: [
      { date: "2026-05-04", kind: "record", text: "Health plan check opened for the food facility. Pending inspection." },
      { date: "2026-05-05", kind: "lead", text: "Lead added to OpeningSignal, pre-open." },
      { date: "2026-06-12", kind: "record", text: "Local press: new location, with a sister concept opening next door." },
      { date: "2026-10-21", kind: "won", text: "Won by Toast. The same rep won the sister concept, Pop Pie Co., the same day." },
      { date: "2026-11-05", kind: "record", text: "Owner posts that permits are in and construction has started." },
    ],
    takeaway: "Two accounts from one plan check, closed while the space was still being built.",
  },
  {
    id: "burbank-cafe",
    name: "Last Sip Café",
    vendor: "Toast",
    concept: "Café",
    place: "Burbank, CA",
    firstSignal: "New company filing",
    events: [
      { date: "2026-05-19", kind: "record", text: "New company registered." },
      { date: "2026-08-17", kind: "lead", text: "Lead added to OpeningSignal, pre-open." },
      { date: "2026-08-20", kind: "record", text: "City lists it as a coming-soon business." },
      { date: "2026-08-21", kind: "won", text: "Won by Toast." },
      { date: "2026-08-28", kind: "record", text: "Health inspection." },
      { date: "2026-09-20", kind: "open", text: "Posts that it is open." },
    ],
    takeaway: "Four days from lead to won, a month before opening day.",
  },
  {
    id: "burbank-patisserie",
    name: "Saint Honoré Patisserie",
    vendor: "Toast",
    concept: "Patisserie from an executive pastry chef",
    place: "Burbank, CA",
    firstSignal: "\"Coming soon\" social profile",
    events: [
      { date: "2026-08-17", kind: "lead", text: "Lead added to OpeningSignal, pre-open." },
      { date: "2026-08-18", kind: "record", text: "Instagram bio reads \"coming soon\" and names the chef and the street." },
      { date: "2026-09-15", kind: "won", text: "Won by Toast." },
      { date: "2026-09-28", kind: "record", text: "City lists it as coming soon. No date given." },
      { date: "2026-10", kind: "open", text: "Opens." },
    ],
    takeaway: "No permit, no liquor license. A social profile and a city list were enough.",
  },
  {
    id: "sherman-oaks-sushi",
    name: "Sumi Sushi",
    vendor: "Toast",
    concept: "Sushi restaurant",
    place: "Sherman Oaks, Los Angeles",
    firstSignal: "Building permit",
    events: [
      { date: "2023-09-14", kind: "record", text: "Operating company formed." },
      { date: "2026-02-17", kind: "lead", text: "Lead added to OpeningSignal, pre-open." },
      { date: "2026-03-18", kind: "record", text: "Building permit finaled at the restaurant space." },
      { date: "2026-03-23", kind: "won", text: "Won by Toast." },
      { date: "2026-08", kind: "open", text: "Opens." },
    ],
    takeaway: "Won about four months before opening, right after the buildout permit closed.",
  },
  {
    id: "delray-beach-bar",
    name: "Pale Flower",
    vendor: "Square",
    concept: "Bar",
    place: "Delray Beach, FL",
    firstSignal: "Health plan review",
    events: [
      { date: "2026-08-04", kind: "record", text: "Health plan review filed. New application, in process." },
      { date: "2026-08-08", kind: "lead", text: "Lead added to OpeningSignal, with the applicant's email and phone from the filing." },
      { date: "2026-09-01", kind: "won", text: "Won by Square." },
    ],
    takeaway: "The filing itself carried a direct contact. Won while the plan review was still in process.",
  },
  {
    id: "miami-burgers",
    name: "Big Moes Burger",
    vendor: "Square",
    concept: "Burger restaurant",
    place: "Miami, FL",
    firstSignal: "Health plan review",
    events: [
      { date: "2026-07-31", kind: "record", text: "Health plan review filed." },
      { date: "2026-08-04", kind: "lead", text: "Lead added to OpeningSignal, pre-open." },
      { date: "2026-09-04", kind: "won", text: "Won by Square." },
    ],
    takeaway: "A month from plan review to won.",
  },
  {
    id: "jupiter-farm-cafe",
    name: "Fabricant Farms",
    vendor: "Square",
    concept: "Farm café in a former café space",
    place: "Jupiter, FL",
    firstSignal: "Health plan review",
    events: [
      { date: "2026-08-25", kind: "record", text: "Health plan review filed. In process." },
      { date: "2026-08-26", kind: "lead", text: "Lead added to OpeningSignal, pre-open." },
      { date: "2026-09-03", kind: "record", text: "Local press: coming soon to the former café space." },
      { date: "2026-09-14", kind: "won", text: "Won by Square." },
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

/** True when the restaurant has opened. */
export function isLive(deal: WonDeal): boolean {
  return deal.events.some((event) => event.kind === "open");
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

/** Rotating phrases after "Find" in the landing hero: 6 restaurant, 4 retail (60/40). */
export const RESTAURANT_PHRASES = [
  "New Restaurant Openings",
  "Pre Open Restaurants",
  "Chain Expansions",
  "Opening Soon Coffee Shops",
  "New Bakeries & Cafes",
  "New Bars & Breweries",
] as const;

/** Index 0 is the widest phrase of all; it paints first (see TextPrism). */
export const RETAIL_PHRASES = [
  "New Specialty Grocery Stores",
  "Pre Open Med Spas",
  "Pre Open Fitness Studios",
  "Retail Store Openings",
] as const;

type Kind = "restaurant" | "retail";

/**
 * Kind of each slot after slot 0 (the widest retail phrase). Retail lands at
 * slots 0, 2, 5 and 8 of 10, so two retail phrases never show back to back,
 * even when the rotation wraps.
 */
const SLOT_KINDS: readonly Kind[] = ["restaurant", "retail", "restaurant", "restaurant", "retail", "restaurant", "restaurant", "retail", "restaurant"];

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const next = [...items];

  for (let index = next.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [next[index], next[swapIndex]] = [next[swapIndex], next[index]];
  }

  return next;
}

/**
 * The rotation order. Slot 0 is always the widest phrase. The rest follow the
 * fixed restaurant/retail pattern, each kind shuffled within itself.
 * `random` = null keeps the listed order (server render and first paint).
 */
export function heroPhraseOrder(random: (() => number) | null = null): string[] {
  const [widest, ...otherRetail] = RETAIL_PHRASES;
  const restaurant = random ? shuffled(RESTAURANT_PHRASES, random) : [...RESTAURANT_PHRASES];
  const retail = random ? shuffled(otherRetail, random) : [...otherRetail];
  const order: string[] = [widest];

  for (const kind of SLOT_KINDS) {
    const next = kind === "retail" ? retail.shift() : restaurant.shift();

    if (next) order.push(next);
  }

  return order;
}

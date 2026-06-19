// Catalog of restaurant-tech / distribution companies used to power the
// interactive company picker on the onboarding survey.
//
// Logo resolution order (handled by <CompanyLogo />):
//   1. `logo`  -> local transparent PNG in /public/logos
//   2. `icon`  -> Simple Icons CDN (https://cdn.simpleicons.org/<slug>/<hex>)
//   3. monogram fallback (brand-colored initials) if both fail
//
// `keywords` drive the fuzzy/regex match in <CompanySelect />. Keep them
// lowercase; include common aliases, parent brands, and abbreviations.

export type CompanyCategory =
  | "POS / Payments"
  | "Reservations / Front-of-house"
  | "Food & Beverage Distribution"
  | "Payroll / HR / Scheduling"
  | "Online Ordering / Delivery"
  | "Inventory / Back office";

export type Company = {
  id: string;
  name: string;
  category: CompanyCategory;
  /** lowercase aliases / tokens used for matching */
  keywords: string[];
  /** local PNG filename in /public/logos (preferred when present) */
  logo?: string;
  /** Simple Icons slug, served from cdn.simpleicons.org */
  icon?: string;
  /** brand hex (no #) — tints the Simple Icons SVG + the monogram fallback */
  brandColor: string;
};

export const COMPANY_CATALOG: Company[] = [
  // ---- POS / Payments ----
  { id: "toast", name: "Toast", category: "POS / Payments", keywords: ["toast", "toasttab", "toast pos"], logo: "toast.png", brandColor: "FF4C00" },
  { id: "square", name: "Square (Block)", category: "POS / Payments", keywords: ["square", "block", "square pos"], logo: "square.png", icon: "square", brandColor: "3E4348" },
  { id: "clover", name: "Clover (Fiserv)", category: "POS / Payments", keywords: ["clover", "fiserv"], logo: "clover.png", brandColor: "4CAF50" },
  { id: "spoton", name: "SpotOn", category: "POS / Payments", keywords: ["spoton", "spot on"], logo: "spoton.png", brandColor: "16A34A" },
  { id: "lightspeed", name: "Lightspeed", category: "POS / Payments", keywords: ["lightspeed", "light speed"], logo: "lightspeed.png", icon: "lightspeed", brandColor: "F03E2F" },
  { id: "touchbistro", name: "TouchBistro", category: "POS / Payments", keywords: ["touchbistro", "touch bistro"], logo: "touchbistro.png", brandColor: "0E7C7B" },
  { id: "revel", name: "Revel Systems", category: "POS / Payments", keywords: ["revel", "revel systems"], logo: "revel.png", brandColor: "1565C0" },
  { id: "aloha-ncr", name: "Aloha / NCR Voyix", category: "POS / Payments", keywords: ["aloha", "ncr", "voyix", "ncr voyix"], icon: "ncr", brandColor: "008000" },
  { id: "oracle-simphony", name: "Oracle Simphony / Micros", category: "POS / Payments", keywords: ["oracle", "simphony", "micros", "oracle simphony"], logo: "oracle.png", icon: "oracle", brandColor: "C74634" },
  { id: "shift4", name: "Shift4 / SkyTab", category: "POS / Payments", keywords: ["shift4", "shift 4", "skytab", "sky tab"], logo: "shift4.png", brandColor: "0A2540" },
  { id: "heartland", name: "Heartland (Global Payments)", category: "POS / Payments", keywords: ["heartland", "global payments", "globalpayments"], logo: "global-payments.png", brandColor: "0B5FFF" },

  // ---- Reservations / Front-of-house ----
  { id: "opentable", name: "OpenTable", category: "Reservations / Front-of-house", keywords: ["opentable", "open table"], logo: "opentable.png", icon: "opentable", brandColor: "DA3743" },
  { id: "resy", name: "Resy (Amex)", category: "Reservations / Front-of-house", keywords: ["resy", "amex", "american express"], logo: "resy.png", brandColor: "E5392F" },
  { id: "sevenrooms", name: "SevenRooms", category: "Reservations / Front-of-house", keywords: ["sevenrooms", "seven rooms", "7rooms"], logo: "sevenrooms.png", brandColor: "111111" },
  { id: "tock", name: "Tock", category: "Reservations / Front-of-house", keywords: ["tock", "exploretock"], logo: "tock.png", brandColor: "1A1A1A" },
  { id: "yelp-guest-manager", name: "Yelp Guest Manager", category: "Reservations / Front-of-house", keywords: ["yelp", "guest manager", "yelp guest"], icon: "yelp", brandColor: "FF1A1A" },

  // ---- Food & Beverage Distribution ----
  { id: "sysco", name: "Sysco", category: "Food & Beverage Distribution", keywords: ["sysco"], logo: "sysco.png", brandColor: "0072CE" },
  { id: "us-foods", name: "US Foods", category: "Food & Beverage Distribution", keywords: ["us foods", "usfoods", "u.s. foods"], logo: "us-foods.png", brandColor: "D71920" },
  { id: "pfg", name: "Performance Food Group (PFG)", category: "Food & Beverage Distribution", keywords: ["performance food", "pfg", "performance food group", "vistar"], logo: "pfg.png", brandColor: "C8102E" },
  { id: "gfs", name: "Gordon Food Service (GFS)", category: "Food & Beverage Distribution", keywords: ["gordon", "gfs", "gordon food", "gordon food service"], brandColor: "E31837" },
  { id: "reyes", name: "Reyes Holdings / Beverage Group", category: "Food & Beverage Distribution", keywords: ["reyes", "reyes holdings", "reyes beverage"], logo: "reyes.png", brandColor: "B22222" },
  { id: "sgws", name: "Southern Glazer's Wine & Spirits", category: "Food & Beverage Distribution", keywords: ["southern glazer", "glazers", "sgws", "sgbw", "wine & spirits", "wine and spirits"], logo: "sgws.png", brandColor: "1F3864" },
  { id: "rndc", name: "Republic National (RNDC)", category: "Food & Beverage Distribution", keywords: ["rndc", "republic national", "republic national distributing"], brandColor: "002F6C" },
  { id: "breakthru", name: "Breakthru Beverage", category: "Food & Beverage Distribution", keywords: ["breakthru", "breakthru beverage", "break thru"], brandColor: "00263A" },
  { id: "cheney", name: "Cheney Brothers", category: "Food & Beverage Distribution", keywords: ["cheney", "cheney brothers", "cheney bros"], brandColor: "C8102E" },
  { id: "shamrock", name: "Shamrock Foods", category: "Food & Beverage Distribution", keywords: ["shamrock", "shamrock foods"], brandColor: "1E7D34" },

  // ---- Payroll / HR / Scheduling ----
  { id: "adp", name: "ADP", category: "Payroll / HR / Scheduling", keywords: ["adp", "automatic data processing"], icon: "adp", brandColor: "D0271D" },
  { id: "gusto", name: "Gusto", category: "Payroll / HR / Scheduling", keywords: ["gusto"], icon: "gusto", brandColor: "F45D48" },
  { id: "paychex", name: "Paychex", category: "Payroll / HR / Scheduling", keywords: ["paychex"], logo: "paychex.png", brandColor: "004B8D" },
  { id: "paycom", name: "Paycom", category: "Payroll / HR / Scheduling", keywords: ["paycom"], brandColor: "1A9E4B" },
  { id: "rippling", name: "Rippling", category: "Payroll / HR / Scheduling", keywords: ["rippling"], icon: "rippling", brandColor: "F5C518" },
  { id: "justworks", name: "Justworks", category: "Payroll / HR / Scheduling", keywords: ["justworks", "just works"], brandColor: "00A4B4" },
  { id: "7shifts", name: "7shifts", category: "Payroll / HR / Scheduling", keywords: ["7shifts", "7 shifts", "seven shifts"], brandColor: "3CB371" },
  { id: "homebase", name: "Homebase", category: "Payroll / HR / Scheduling", keywords: ["homebase", "home base", "joinhomebase"], brandColor: "2563EB" },
  { id: "wheniwork", name: "When I Work", category: "Payroll / HR / Scheduling", keywords: ["when i work", "wheniwork"], brandColor: "51A3DA" },
  { id: "deputy", name: "Deputy", category: "Payroll / HR / Scheduling", keywords: ["deputy"], brandColor: "FF5252" },

  // ---- Online Ordering / Delivery ----
  { id: "doordash", name: "DoorDash", category: "Online Ordering / Delivery", keywords: ["doordash", "door dash"], icon: "doordash", brandColor: "FF3008" },
  { id: "ubereats", name: "Uber Eats", category: "Online Ordering / Delivery", keywords: ["uber eats", "ubereats", "uber"], icon: "ubereats", brandColor: "06C167" },
  { id: "grubhub", name: "Grubhub", category: "Online Ordering / Delivery", keywords: ["grubhub", "grub hub", "seamless"], logo: "grubhub.png", brandColor: "F63440" },
  { id: "olo", name: "Olo", category: "Online Ordering / Delivery", keywords: ["olo"], brandColor: "1A1A1A" },
  { id: "chownow", name: "ChowNow", category: "Online Ordering / Delivery", keywords: ["chownow", "chow now"], logo: "chownow.png", brandColor: "DA552F" },

  // ---- Inventory / Back office ----
  { id: "marginedge", name: "MarginEdge", category: "Inventory / Back office", keywords: ["marginedge", "margin edge"], logo: "marginedge.png", brandColor: "1C3F94" },
  { id: "restaurant365", name: "Restaurant365", category: "Inventory / Back office", keywords: ["restaurant365", "restaurant 365", "r365"], logo: "restaurant365.png", brandColor: "00B5E2" },
  { id: "xtrachef", name: "xtraCHEF (Toast)", category: "Inventory / Back office", keywords: ["xtrachef", "xtra chef", "extrachef"], brandColor: "FF4C00" },
  { id: "bluecart", name: "BlueCart", category: "Inventory / Back office", keywords: ["bluecart", "blue cart"], brandColor: "2D6CDF" },
  { id: "quickbooks", name: "QuickBooks", category: "Inventory / Back office", keywords: ["quickbooks", "quick books", "intuit", "qbo"], icon: "quickbooks", brandColor: "2CA01C" },
];

/** Escape a user string so it can be used inside a RegExp. */
function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Match companies against a free-text query using a simple case-insensitive
 * regex over each company's name + keyword aliases.
 *
 * - Empty / whitespace query returns [] (caller hides the dropdown).
 * - Prefix matches rank above mid-string matches; ties keep catalog order.
 */
export function matchCompanies(query: string, limit = 6): Company[] {
  const q = query.trim().toLowerCase();
  if (q.length < 1) return [];

  const re = new RegExp(escapeRegExp(q), "i");

  const scored: { company: Company; score: number }[] = [];
  for (const company of COMPANY_CATALOG) {
    const haystacks = [company.name.toLowerCase(), ...company.keywords];
    let best = Infinity;
    for (const h of haystacks) {
      if (!re.test(h)) continue;
      // Prefix hit scores 0, otherwise the index of the match (lower = better).
      const idx = h.indexOf(q);
      best = Math.min(best, idx === 0 ? 0 : idx === -1 ? 50 : idx + 1);
    }
    if (best !== Infinity) scored.push({ company, score: best });
  }

  scored.sort((a, b) => a.score - b.score);
  return scored.slice(0, limit).map((s) => s.company);
}

/** Find a catalog entry whose name exactly equals the given value. */
export function findCompanyByName(name: string): Company | undefined {
  const n = name.trim().toLowerCase();
  return COMPANY_CATALOG.find((c) => c.name.toLowerCase() === n);
}

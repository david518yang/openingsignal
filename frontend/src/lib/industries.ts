/**
 * Industry landing pages. One record per vendor category we sell to.
 * Drives /industry/[slug], the /industry hub, nav, footer, sitemap and llms.txt.
 *
 * Copy rules: answer the buyer's question in the first paragraph (search and
 * AI answers quote it), use plain words, and claim only what the product does.
 */

export interface IndustryStage {
  stage: string;
  timing: string;
  note: string;
}

export interface IndustrySignal {
  name: string;
  detail: string;
}

export interface IndustryFaq {
  question: string;
  answer: string;
}

export interface Industry {
  slug: string;
  /** Short name for nav and footer. */
  label: string;
  /** Who the page is for, as a plural noun phrase. */
  audience: string;
  metaTitle: string;
  metaDescription: string;
  h1: string;
  /** Answer-first summary, 40-70 words. */
  lede: string;
  window: { label: string; timing: string };
  timeline: IndustryStage[];
  /** Index into timeline of the best stage to reach out. */
  engageAt: number;
  signals: IndustrySignal[];
  /** Made-up but realistic lead. Contact details are masked on the page. */
  example: {
    name: string;
    address: string;
    opening: string;
    /** Fields this vendor category cares about most. */
    fields: [string, string][];
    owner: { name: string; role: string };
    phone: string;
    email: string;
    /** The record that makes this lead worth a call now. */
    signal: {
      kind: string;
      source: string;
      date: string;
      title: string;
      lines: [string, string][];
    };
  };
  faqs: IndustryFaq[];
}

const SHARED_FAQS: IndustryFaq[] = [
  {
    question: "Where does OpeningSignal get its data?",
    answer:
      "From public records and public web sources: business registrations, building and planning permits, health plan checks, liquor license applications, local press, restaurant websites and social posts. We match records that describe the same business and address into one lead.",
  },
  {
    question: "How is this different from a bought lead list?",
    answer:
      "Lead lists are built once and age fast. OpeningSignal checks sources every day and updates each lead as new filings appear, so you see the opening stage and the evidence behind it, not just a name and address.",
  },
  {
    question: "Does OpeningSignal work with Salesforce and HubSpot?",
    answer:
      "Yes. You can push leads to Salesforce or HubSpot and track each one through contacted, meeting set, won or lost in OpeningSignal.",
  },
  {
    question: "Which markets do you cover?",
    answer:
      "We cover a growing list of US metros. The coverage page lists each market and how many open leads it has right now.",
  },
];

const INDUSTRY_RECORDS: Industry[] = [
  {
    slug: "point-of-sale",
    label: "Point of Sale",
    audience: "POS sales teams",
    metaTitle: "New Restaurant Leads for POS Sales Reps | OpeningSignal",
    metaDescription:
      "Find restaurants in your territory during buildout, before they pick a POS. Daily pre-opening leads from permits, filings and liquor licenses.",
    h1: "New restaurant leads for POS sales teams",
    lede: "Most restaurants choose a POS during buildout, about 6 to 10 weeks before opening. OpeningSignal finds restaurants in your territory from business filings, building permits, health plan checks and liquor applications, so you can start the conversation before a competitor or a bundled processor does.",
    window: { label: "Best window", timing: "6-10 weeks before opening" },
    timeline: [
      { stage: "Business filed", timing: "~6 months out", note: "LLC or DBA registered. Concept often unclear." },
      { stage: "Permits filed", timing: "~5 months out", note: "Tenant improvement and hood permits name the address." },
      { stage: "Buildout", timing: "~3 months out", note: "Owner is on site and taking vendor meetings." },
      { stage: "POS selection", timing: "6-10 weeks out", note: "Hardware, menu setup and payments get decided." },
      { stage: "Staff training", timing: "~2 weeks out", note: "System is installed. Switching is now unlikely." },
      { stage: "Opening", timing: "Day 0", note: "Most competitors find the restaurant here." },
    ],
    engageAt: 3,
    signals: [
      { name: "Building permits", detail: "Tenant improvement, hood and signage work at a restaurant address." },
      { name: "Health plan checks", detail: "Food facility plan review, usually 2-4 months before opening." },
      { name: "Liquor license applications", detail: "A bar program means more terminals and a larger deal." },
      { name: "Business registrations", detail: "New LLCs and DBAs tied to the same address or owner." },
      { name: "Press and social", detail: "Coming-soon posts and local news that confirm timing." },
    ],
    example: {
      name: "Baan Suan Thai Kitchen",
      address: "1847 Divisadero St, San Francisco, CA",
      opening: "Est. late January",
      fields: [
        ["Service", "Full service, 68 seats"],
        ["Bar", "Type 41 beer & wine, pending"],
        ["POS listed", "None on permit or website"],
        ["Prior tenant", "Café, closed 2025"],
      ],
      owner: { name: "Nok Phanit", role: "Managing member" },
      phone: "(415) 902-••••",
      email: "n•••@baansuanthai.com",
      signal: {
        kind: "Building permit",
        source: "sf.gov · DBI",
        date: "Issued Nov 3, 2026",
        title: "Tenant improvement: full-service restaurant with bar",
        lines: [["Permit", "202611038842"], ["Scope", "Interior remodel, new bar, 2,400 sq ft"], ["Status", "Issued"]],
      },
    },
    faqs: [
      {
        question: "When do restaurants choose a POS system?",
        answer:
          "Usually during buildout, 6 to 10 weeks before opening. By opening week the hardware is installed and staff are trained, so reps who arrive then are asking the owner to switch.",
      },
      {
        question: "Can I see who the owner is?",
        answer:
          "Often, yes. We pull owner and manager names from business registrations, permits and licenses, and add a phone or email when a public source lists one. Coverage varies by city and record type.",
      },
      ...SHARED_FAQS,
    ],
  },
  {
    slug: "food-distributors",
    label: "Food Distribution",
    audience: "food and beverage distributors",
    metaTitle: "New Restaurant Leads for Food & Beverage Distributors | OpeningSignal",
    metaDescription:
      "Reach new restaurants while the chef is still building the menu and choosing suppliers. Pre-opening leads from permits and filings, updated daily.",
    h1: "New restaurant leads for food and beverage distributors",
    lede: "Chefs choose suppliers while they build the menu, usually 2 to 4 months before opening. OpeningSignal finds those restaurants from permits, health plan checks and business filings, so your rep can bring samples to the tasting instead of asking a chef to rewrite a menu after launch.",
    window: { label: "Best window", timing: "2-4 months before opening" },
    timeline: [
      { stage: "Lease signed", timing: "~7 months out", note: "Concept and address are set." },
      { stage: "Menu development", timing: "~5 months out", note: "Chef tests recipes and specs products." },
      { stage: "Supplier selection", timing: "2-4 months out", note: "Broadline and specialty accounts get opened." },
      { stage: "Buildout", timing: "~2 months out", note: "Kitchen goes in. First orders are scheduled." },
      { stage: "Opening", timing: "Day 0", note: "Supplier relationships are already in place." },
    ],
    engageAt: 2,
    signals: [
      { name: "Health plan checks", detail: "Food facility review shows a working kitchen is coming." },
      { name: "Building permits", detail: "Kitchen and hood work confirm a full menu, not a pop-up." },
      { name: "Business registrations", detail: "New entities and DBAs, often months before press." },
      { name: "Concept signals", detail: "Name, website and social posts that show cuisine and format." },
      { name: "Multi-unit operators", detail: "Known groups opening another location." },
    ],
    example: {
      name: "Osteria Fina",
      address: "412 E 4th St, Long Beach, CA",
      opening: "Est. February",
      fields: [
        ["Cuisine", "Coastal Italian, house pasta"],
        ["Seats", "84 plus a 20-seat patio"],
        ["Executive chef", "Daniel Reyes"],
        ["Menu", "Not published yet"],
      ],
      owner: { name: "Carla Benedetti", role: "Owner" },
      phone: "(562) 437-••••",
      email: "c•••@osteriafina.com",
      signal: {
        kind: "Health plan check",
        source: "Long Beach Health Dept.",
        date: "Approved Oct 29, 2026",
        title: "Food facility plan review: full-service restaurant",
        lines: [["Plan", "PR-26-0412"], ["Kitchen", "Walk-in cooler, 8-burner range, pasta station"], ["Status", "Approved"]],
      },
    },
    faqs: [
      {
        question: "When do new restaurants choose their food suppliers?",
        answer:
          "During menu development, about 2 to 4 months before opening. Recipes are specced around the products the chef tests, so the distributor at the tasting usually gets the account.",
      },
      {
        question: "Can I tell what kind of restaurant it is?",
        answer:
          "Usually. We classify each lead by cuisine and service style from its name, permits, website and social posts, and you can filter by those fields.",
      },
      ...SHARED_FAQS,
    ],
  },
  {
    slug: "equipment",
    label: "Equipment & Supplies",
    audience: "restaurant equipment and supply sales teams",
    metaTitle: "Restaurant Leads for Equipment & Supply Sales | OpeningSignal",
    metaDescription:
      "Find restaurants during kitchen design, before the equipment package is locked. Leads from building permits and plan checks, updated daily.",
    h1: "Restaurant leads for equipment and supply sales",
    lede: "The equipment package is set when the kitchen is designed, often 3 to 5 months before opening. OpeningSignal finds restaurants as building permits and health plan checks are filed, so you can reach the owner or designer while hoods, refrigeration and cooking lines are still being specced.",
    window: { label: "Best window", timing: "3-5 months before opening" },
    timeline: [
      { stage: "Permits filed", timing: "~6 months out", note: "Address and scope of work become public." },
      { stage: "Kitchen design", timing: "~5 months out", note: "Layout, hood and drains are drawn." },
      { stage: "Equipment spec", timing: "3-5 months out", note: "Models and quantities get chosen." },
      { stage: "Purchase order", timing: "~2 months out", note: "Package is bid and ordered." },
      { stage: "Installation", timing: "~1 month out", note: "Only small add-ons are still open." },
      { stage: "Opening", timing: "Day 0", note: "Next big purchase is years away." },
    ],
    engageAt: 2,
    signals: [
      { name: "Building permits", detail: "Tenant improvement, hood and grease interceptor work." },
      { name: "Health plan checks", detail: "Food facility plans list the kitchen scope." },
      { name: "Contractor and designer names", detail: "Included when the permit record lists them." },
      { name: "Second-generation spaces", detail: "Former restaurant sites that may reuse equipment." },
      { name: "Business registrations", detail: "New owners behind the build." },
    ],
    example: {
      name: "Forno Rosso Pizzeria",
      address: "3150 S Bristol St, Costa Mesa, CA",
      opening: "Est. April",
      fields: [
        ["Kitchen", "1,100 sq ft, wood-fired oven"],
        ["Building", "New construction pad"],
        ["Contractor", "Halvorsen Builders"],
        ["Size", "3,200 sq ft, 96 seats"],
      ],
      owner: { name: "Marco Ferrante", role: "Managing member" },
      phone: "(714) 668-••••",
      email: "m•••@fornorossopizza.com",
      signal: {
        kind: "Building permit",
        source: "Costa Mesa Building Division",
        date: "Filed Oct 14, 2026",
        title: "Type I hood and grease interceptor",
        lines: [["Permit", "BC26-01187"], ["Scope", "Hood, 1,500 gal interceptor, gas line"], ["Status", "In plan review"]],
      },
    },
    faqs: [
      {
        question: "How early do you see building permits?",
        answer:
          "Usually 3 to 6 months before opening, within a few days of the city publishing the record. Timing depends on how often each city updates its permit portal.",
      },
      {
        question: "Do you include contractor information?",
        answer:
          "When the permit record lists a contractor, architect or designer, yes. Availability varies by jurisdiction.",
      },
      ...SHARED_FAQS,
    ],
  },
  {
    slug: "online-ordering",
    label: "Online Ordering",
    audience: "online ordering and delivery platforms",
    metaTitle: "Restaurant Leads for Online Ordering & Delivery Platforms | OpeningSignal",
    metaDescription:
      "Reach restaurants before opening and in the first months after. Pre-opening and newly opened restaurant leads for ordering and delivery sales teams.",
    h1: "Restaurant leads for online ordering and delivery platforms",
    lede: "Many restaurants open without online ordering and add it 1 to 3 months later, once operations settle. OpeningSignal tracks restaurants from first permit through opening, so you can pitch before launch or time your outreach to the weeks after opening when owners look for more sales.",
    window: { label: "Best window", timing: "Pre-opening to 3 months after" },
    timeline: [
      { stage: "Permits filed", timing: "~5 months out", note: "Restaurant is confirmed at an address." },
      { stage: "Buildout", timing: "~3 months out", note: "Ordering may be bundled with POS." },
      { stage: "Opening", timing: "Day 0", note: "Owner focuses on dine-in service." },
      { stage: "Stabilizing", timing: "1-2 months after", note: "Early traffic levels off." },
      { stage: "Adding channels", timing: "2-3 months after", note: "Owner looks at delivery and direct ordering." },
    ],
    engageAt: 4,
    signals: [
      { name: "Opening dates", detail: "Estimated and confirmed opening dates for timed follow-up." },
      { name: "Health permits", detail: "Final permits are the closest public sign of opening." },
      { name: "Concept and format", detail: "Fast casual, takeout-friendly and ghost kitchen concepts." },
      { name: "Web and social", detail: "Whether the restaurant already lists an ordering link." },
      { name: "Building permits", detail: "The earliest signal, for pre-launch bundles." },
    ],
    example: {
      name: "Menya Kotetsu",
      address: "2140 Shattuck Ave, Berkeley, CA",
      opening: "Opened Sep 30",
      fields: [
        ["Format", "Counter service, 32 seats"],
        ["Cuisine", "Tonkotsu ramen and tsukemen"],
        ["Opened", "Sep 30, 2026"],
        ["Hours", "Lunch and dinner, 7 days"],
      ],
      owner: { name: "Kenji Watanabe", role: "Owner" },
      phone: "(510) 845-••••",
      email: "k•••@menyakotetsu.com",
      signal: {
        kind: "Website check",
        source: "menyakotetsu.com",
        date: "Checked Nov 12, 2026",
        title: "No online ordering link found",
        lines: [["Website", "Menu and hours only"], ["Instagram", "\"Now open! Dine-in 11–9\" · Sep 30"], ["Delivery apps", "Not listed"]],
      },
    },
    faqs: [
      {
        question: "When do new restaurants add online ordering?",
        answer:
          "Some launch with it, often bundled with their POS. Many add it 1 to 3 months after opening, once service is steady and early traffic slows.",
      },
      {
        question: "How long from permit to opening?",
        answer:
          "Usually 3 to 6 months from the first building permit, and 2 to 8 weeks from the final health permit. Timing varies by city and by how much construction the space needs.",
      },
      ...SHARED_FAQS,
    ],
  },
  {
    slug: "alcohol-distribution",
    label: "Alcohol Distribution",
    audience: "beer, wine and spirits distributors",
    metaTitle: "New Restaurant & Bar Leads for Alcohol Distributors | OpeningSignal",
    metaDescription:
      "See new liquor license applications matched to restaurant and bar openings. Reach venues while they build the drink menu, 2-5 months before opening.",
    h1: "New restaurant and bar leads for alcohol distributors",
    lede: "A new venue files its liquor license application months before opening and builds its drink menu soon after. OpeningSignal matches license applications to permits and filings at the same address, so beer, wine and spirits reps can reach the owner or bar manager while the list is still open.",
    window: { label: "Best window", timing: "2-5 months before opening" },
    timeline: [
      { stage: "Lease signed", timing: "~7 months out", note: "Concept and address are set." },
      { stage: "License filed", timing: "~5 months out", note: "Application becomes public record." },
      { stage: "Menu planning", timing: "~3 months out", note: "Wine list and cocktail program take shape." },
      { stage: "Bar design", timing: "~2 months out", note: "Draft lines, wells and back bar get set." },
      { stage: "Inventory order", timing: "~3 weeks out", note: "Opening order is placed." },
      { stage: "Opening", timing: "Day 0", note: "Lists are printed and tap handles installed." },
    ],
    engageAt: 2,
    signals: [
      { name: "Liquor license applications", detail: "New applications by license type, such as on-sale beer and wine or general." },
      { name: "License transfers", detail: "Ownership changes at existing venues." },
      { name: "Building permits", detail: "Bar buildout at the same address." },
      { name: "Concept signals", detail: "Bar-forward venues versus restaurants with a small beverage list." },
      { name: "Press and social", detail: "Bar manager hires and opening announcements." },
    ],
    example: {
      name: "The Lantern Room",
      address: "2209 E 4th St, Long Beach, CA",
      opening: "Est. March",
      fields: [
        ["Kitchen", "Small plates, no fryer"],
        ["Patio", "16 seats"],
        ["Concept", "Wine bar, 40 seats"],
        ["Draft lines", "8 planned"],
      ],
      owner: { name: "Jess Molina", role: "Owner and wine director" },
      phone: "(562) 591-••••",
      email: "j•••@thelanternroomlb.com",
      signal: {
        kind: "Liquor license",
        source: "California ABC",
        date: "Filed Sep 22, 2026",
        title: "Type 41 · On-sale beer and wine, eating place",
        lines: [["License", "2026-0841173"], ["Applicant", "Lantern Room LLC"], ["Status", "Pending"]],
      },
    },
    faqs: [
      {
        question: "Which liquor license types do you track?",
        answer:
          "The on-sale types restaurants and bars use. In California that includes Type 41 (beer and wine eating place), Type 47 (general eating place) and Type 48 (general public premises). Other states use their own codes, and we map them to the same categories.",
      },
      {
        question: "Can I separate bars from restaurants?",
        answer:
          "Yes. You can filter by license type and concept signals to focus on bar-forward venues or restaurants with a full beverage program.",
      },
      ...SHARED_FAQS,
    ],
  },
  {
    slug: "payroll",
    label: "Payroll",
    audience: "payroll and HR providers",
    metaTitle: "Restaurant Leads for Payroll & HR Providers | OpeningSignal",
    metaDescription:
      "Reach restaurant owners before they start hiring and pick a payroll provider. Pre-opening leads from permits and business filings, updated daily.",
    h1: "Restaurant leads for payroll and HR providers",
    lede: "New restaurants set up payroll when they start hiring, about 3 to 6 weeks before opening. OpeningSignal finds them earlier, from business filings and building permits, so you can reach the owner before they default to their accountant's pick or a POS bundle.",
    window: { label: "Best window", timing: "4-8 weeks before opening" },
    timeline: [
      { stage: "Permits filed", timing: "~5 months out", note: "New business and address confirmed." },
      { stage: "Buildout", timing: "~3 months out", note: "Owner plans the team and budget." },
      { stage: "Hiring starts", timing: "4-8 weeks out", note: "Job posts go up. Payroll gets chosen." },
      { stage: "Payroll setup", timing: "~3 weeks out", note: "Accounts, tax IDs and onboarding." },
      { stage: "Staff training", timing: "~1 week out", note: "First pay run is scheduled." },
      { stage: "Opening", timing: "Day 0", note: "Switching providers mid-service is rare." },
    ],
    engageAt: 2,
    signals: [
      { name: "Business registrations", detail: "New LLCs and corporations with officer names." },
      { name: "Building permits", detail: "Confirms a real buildout, not a shell entity." },
      { name: "Hiring posts", detail: "Job listings that show hiring has started." },
      { name: "Service style", detail: "Full service with a bar needs more staff than counter service." },
      { name: "Multi-unit operators", detail: "Groups adding locations to an existing payroll." },
    ],
    example: {
      name: "Ember & Oak",
      address: "455 S Lake Ave, Pasadena, CA",
      opening: "Est. mid-January",
      fields: [
        ["Service", "Steakhouse, full bar, 140 seats"],
        ["Size", "6,800 sq ft"],
        ["Entity", "Ember & Oak Hospitality LLC"],
        ["Formed", "Aug 2026"],
      ],
      owner: { name: "Daniel Kessler", role: "Managing member" },
      phone: "(626) 793-••••",
      email: "d•••@emberandoak.com",
      signal: {
        kind: "Job posts",
        source: "culinaryagents.com",
        date: "Posted Nov 4, 2026",
        title: "Ember & Oak is hiring for its opening team",
        lines: [["Roles", "Line cook, sous chef, server, host, bartender"], ["Openings", "6 posts"], ["Note", "\"Opening January 2027\""]],
      },
    },
    faqs: [
      {
        question: "How early can I reach a new restaurant about payroll?",
        answer:
          "Business filings and building permits appear 3 to 6 months before opening. Most owners choose payroll 4 to 8 weeks out, when hiring starts.",
      },
      {
        question: "Do you estimate employee counts?",
        answer:
          "Not directly. Service style is a good proxy: counter service runs lean, while full service with a bar can need three times the staff.",
      },
      ...SHARED_FAQS,
    ],
  },
  {
    slug: "loyalty",
    label: "Loyalty & Marketing",
    audience: "loyalty, gift card and marketing platforms",
    metaTitle: "Restaurant Leads for Loyalty & Marketing Platforms | OpeningSignal",
    metaDescription:
      "Find newly opened restaurants when owners start thinking about repeat guests. Opening dates and concept data for loyalty and marketing sales teams.",
    h1: "Restaurant leads for loyalty and marketing platforms",
    lede: "Restaurant owners rarely buy loyalty or marketing tools before opening. They buy 2 to 6 months after, once early traffic levels off and repeat guests matter. OpeningSignal tracks each restaurant through opening, so you can reach it when the need is real.",
    window: { label: "Best window", timing: "2-6 months after opening" },
    timeline: [
      { stage: "Permits filed", timing: "~5 months out", note: "Restaurant is confirmed." },
      { stage: "Buildout", timing: "~3 months out", note: "Focus is on construction and hiring." },
      { stage: "Soft launch", timing: "~2 weeks out", note: "Friends and family service." },
      { stage: "Opening", timing: "Day 0", note: "Launch traffic is high." },
      { stage: "Retention phase", timing: "2-3 months after", note: "Owner notices who comes back." },
      { stage: "Growth phase", timing: "3-6 months after", note: "Budget opens for marketing tools." },
    ],
    engageAt: 4,
    signals: [
      { name: "Opening dates", detail: "Confirmed opening dates to time outreach after launch." },
      { name: "Concept and format", detail: "Full service and fast casual fit loyalty best." },
      { name: "Multi-unit operators", detail: "Groups that roll one program across locations." },
      { name: "Web and social", detail: "Whether a program or gift cards are already offered." },
      { name: "Pre-opening permits", detail: "Build a list now and contact it after launch." },
    ],
    example: {
      name: "Poke Haus",
      address: "7720 Girard Ave, La Jolla, CA",
      opening: "Opened Aug 30",
      fields: [
        ["Format", "Fast casual, 24 seats"],
        ["Cuisine", "Hawaiian poke bowls"],
        ["Operator", "Haus Hospitality Group"],
        ["Opened", "Aug 30, 2026"],
      ],
      owner: { name: "Kai Nakamura", role: "Founder" },
      phone: "(858) 454-••••",
      email: "k•••@pokehaus.co",
      signal: {
        kind: "Website check",
        source: "pokehaus.co",
        date: "Checked Nov 12, 2026",
        title: "No loyalty program or gift cards",
        lines: [["Locations", "3, newest opened Aug 30"], ["Online", "Menu and ordering only"], ["Rewards", "None found"]],
      },
    },
    faqs: [
      {
        question: "When do restaurants add loyalty programs or gift cards?",
        answer:
          "Usually 2 to 6 months after opening, once operations are steady and owners start to track repeat visits.",
      },
      {
        question: "Which restaurants fit loyalty programs best?",
        answer:
          "Full service and fast casual concepts with frequent repeat visits. You can filter leads by service style and concept.",
      },
      ...SHARED_FAQS,
    ],
  },
];

/** Display order for nav, footer, hub and sitemap. */
const ORDER = [
  "food-distributors",
  "alcohol-distribution",
  "equipment",
  "point-of-sale",
  "online-ordering",
  "payroll",
  "loyalty",
] as const;

export const INDUSTRIES: Industry[] = ORDER.map((slug) => {
  const industry = INDUSTRY_RECORDS.find((record) => record.slug === slug);
  if (!industry) throw new Error(`industries.ts: no record for ${slug}`);
  return industry;
});

export function getIndustry(slug: string): Industry | undefined {
  return INDUSTRIES.find((industry) => industry.slug === slug);
}

export function industryPath(slug: string): string {
  return `/industry/${slug}`;
}

export function industryIcon(slug: string): string {
  return `/icons/industries/${slug}.webp`;
}

/**
 * Comparison pages: OpeningSignal vs other pre-opening lead sources.
 * Drives /compare/[slug], the /compare hub, sitemap and llms.txt.
 *
 * Rules: every claim about a competitor must come from that company's own
 * public site, with the date it was checked. Keep it factual.
 */

export interface ComparisonRow {
  topic: string;
  us: string;
  them: string;
}

export interface CompetitorFaq {
  question: string;
  answer: string;
}

export interface Competitor {
  slug: string;
  name: string;
  /** Their site, shown as plain text (no link juice needed). */
  domain: string;
  metaTitle: string;
  metaDescription: string;
  h1: string;
  /** Direct answer, 40-70 words. */
  answer: string;
  rows: ComparisonRow[];
  /** Why reps pick OpeningSignal over this option. */
  reasons: { title: string; detail: string }[];
  faqs: CompetitorFaq[];
  /** ISO date their public pages (and any hard-coded counts of ours) were checked. */
  checked: string;
}

/** Our own numbers, read from prod on PROOF.asOf. Update them together. */
export const PROOF = {
  asOf: "2026-11-14",
  leads: "14,700+",
  preOpen: "7,000+",
  states: "48",
  cities: "2,000+",
  newLast30Days: "5,600+",
  sourceFeeds: "180+",
  recordsPerLead: "5 to 6",
};

const US_LEAD =
  "One lead per restaurant. Every permit, filing, license and post about the same business and address is merged into it, with an opening stage and estimated window.";

const US_COVERAGE = `${PROOF.states} states and ${PROOF.cities} cities. ${PROOF.leads} leads on the map, ${PROOF.preOpen} of them pre-open, and ${PROOF.newLast30Days} added in the last 30 days.`;
const US_SOURCES = `${PROOF.sourceFeeds} source feeds: state and county business filings, city permit and planning portals, health plan checks, liquor license applications, economic development lists, local press, websites, Instagram and job posts. Each lead carries ${PROOF.recordsPerLead} records on average.`;
const US_ACCURACY = `AI agents check each new record against the lead before it attaches, re-verify pre-opens that go quiet, and remove leads that turn out closed, established, non-food or refiled, with the evidence logged.`;

const US_PRICE =
  "Flat monthly price. Local is $99/month for one metro, Regional is $199/month for up to five, and nationwide coverage is on Enterprise. Every lead in your coverage is included.";

const US_DELIVERY = "Map, daily updates, weekly email, Salesforce and HubSpot export.";

const US_ANALYSIS =
  "AI research agents read every record, search the web and social posts, and write a brief on every lead: the concept, the operator's other locations, alcohol program, build size, what the space used to be, and which record drives the opening estimate.";

const US_CONTACTS =
  "Owner names from filings, plus on-demand enrichment that finds the owner's direct phone (with line type) and email. 10 lookups on Local, 50 on Regional, custom on Enterprise.";

const COVERAGE_REASON = {
  title: `${PROOF.states} states, ${PROOF.sourceFeeds} source feeds`,
  detail: `We read state, county and city records, plus press and social posts, every day. That finds the coffee shops, bakeries and fast casual places that never file for a liquor license, and the ones a single record type misses.`,
};

const ACCURACY_REASON = {
  title: "Leads that are checked, not just collected",
  detail: `A filing is not a restaurant. Our agents test each record against the lead, re-check pre-opens against live sources, and remove the ones that are closed, already open for years, non-food or a refiling. Reps don't spend calls on them.`,
};

const AI_REASON = {
  title: "An AI research brief on every lead",
  detail:
    "Agents read the filings, press, website and Instagram for each lead and write what a rep needs: the concept, the operator's track record, alcohol program, build size and why we think it opens when we say. You start the first call knowing the story.",
};

const ENRICH_REASON = {
  title: "Owner phone and email on demand",
  detail:
    "Filings name the owner but rarely give a way to reach them. Enrichment finds the owner's direct phone and email, so a name turns into a call.",
};

export const COMPETITORS: Competitor[] = [
  {
    slug: "dinetracer",
    name: "DineTracer",
    domain: "dinetracer.com",
    metaTitle: "OpeningSignal vs DineTracer: Pre-Opening Restaurant Leads Compared | OpeningSignal",
    metaDescription:
      "OpeningSignal vs DineTracer for restaurant sales reps: flat pricing vs per-lead credits, merged leads vs filing records, sources, coverage and contacts.",
    h1: "OpeningSignal vs DineTracer",
    answer:
      "DineTracer sells restaurant filing records on credits: about 25 credits, or $0.25 to $0.50, to unlock each lead, and plans start at $150 a month. OpeningSignal covers 48 states to their 23, charges a flat monthly price with every lead in your coverage included, and has AI agents check and brief every lead.",
    rows: [
      { topic: "What a lead is", us: US_LEAD, them: "A filing or permit record you search and unlock. Monitors email new matching records." },
      { topic: "Coverage", us: US_COVERAGE, them: "23 states plus Washington, D.C." },
      { topic: "Accuracy", us: US_ACCURACY, them: "Records as filed. Their site does not describe how renewals, transfers or closed places are filtered out." },
      { topic: "Sources", us: US_SOURCES, them: "Liquor license filings, building permits, health permits, business registrations, Google listings and restaurant websites." },
      { topic: "AI analysis", us: US_ANALYSIS, them: "Filing data and a POS technology lookup. No written analysis per lead." },
      { topic: "Contacts", us: US_CONTACTS, them: "Owner or registered agent from filings, with phone and email when a data match exists. Each unlock costs credits." },
      { topic: "Pricing", us: US_PRICE, them: "Credits. Unlocking a restaurant costs 25 credits. Each lead a Monitor delivers costs 25 credits. Plans from $150/month for 10,000 credits; subscription credits reset monthly." },
      { topic: "Cost per lead", us: "None. Open every lead in your coverage as often as you like.", them: "About $0.25 to $0.50 per unlocked lead, depending on plan." },
      { topic: "Free start", us: "Local and Regional include a 14-day free trial.", them: "50 free credits, enough for 2 unlocks." },
      { topic: "Delivery", us: US_DELIVERY, them: "Search, CSV, email Monitors and webhooks." },
    ],
    reasons: [
      COVERAGE_REASON,
      { title: "One checked lead per restaurant", detail: `Raw filings repeat the same business and include renewals, transfers and established places. We merge them into one lead and our agents remove the ones that aren't real openings.` },
      AI_REASON,
      { title: "No credits to ration", detail: "Every lead in your coverage is included at a flat monthly price. Reps don't have to guess which leads are worth a credit before they see them." },
    ],
    faqs: [
      {
        question: "Is OpeningSignal cheaper than DineTracer?",
        answer:
          "For a rep working one territory, usually yes. OpeningSignal Local is $99 a month with every lead in one metro included. DineTracer plans start at $150 a month, and each unlocked lead costs 25 credits.",
      },
      {
        question: "What is the main difference between OpeningSignal and DineTracer?",
        answer:
          "DineTracer is a searchable database of filing records that you unlock with credits. OpeningSignal merges the records about each restaurant into one lead with an opening stage, estimated window and evidence links, at a flat monthly price.",
      },
    ],
    checked: "2026-11-13",
  },
  {
    slug: "restosignals",
    name: "RestoSignals",
    domain: "restosignals.com",
    metaTitle: "OpeningSignal vs RestoSignals: Pre-Opening Restaurant Leads Compared | OpeningSignal",
    metaDescription:
      "OpeningSignal vs RestoSignals for restaurant sales reps: sources, coverage by state, owner contacts, opening windows and pricing.",
    h1: "OpeningSignal vs RestoSignals",
    answer:
      "RestoSignals is a low-cost feed of liquor, permit and registry signals in 7 states, with an opening score and no emails in the standard plan. OpeningSignal adds press, websites, social posts and health plan checks, gives each lead an opening window and owner contacts where public, and pushes leads to your CRM.",
    rows: [
      { topic: "What a lead is", us: US_LEAD, them: "A venue record with a 0-100 opening score built from government filings." },
      { topic: "Coverage", us: US_COVERAGE, them: "7 states." },
      { topic: "Accuracy", us: US_ACCURACY, them: "A 0-100 opening score from government filings." },
      { topic: "Sources", us: US_SOURCES, them: "State liquor authorities, city permits, health departments and business registries." },
      { topic: "Coverage", us: "Metros in California, Texas, Florida, Illinois, Georgia, New York, Washington, Colorado and more. See the coverage map for ZIP-level detail.", them: "7 states. Strongest in New York and Illinois; Texas has fewer signals." },
      { topic: "AI analysis", us: US_ANALYSIS, them: "A 0-100 opening score." },
      { topic: "Contacts", us: US_CONTACTS, them: "Owner or entity name. Phone mainly in New York City. Email not in the standard plan." },
      { topic: "Pricing", us: US_PRICE, them: "$29/month, or a free preview of 100 leads with contacts locked. API at $0.004 per lead." },
      { topic: "Delivery", us: US_DELIVERY, them: "Dashboard, daily alerts, CSV, API and webhooks." },
    ],
    reasons: [
      COVERAGE_REASON,
      ACCURACY_REASON,
      AI_REASON,
      ENRICH_REASON,
      { title: "Built for a sales team", detail: "Weekly email by territory, saved leads with pipeline stages, and Salesforce and HubSpot export." },
    ],
    faqs: [
      {
        question: "Does RestoSignals include emails?",
        answer:
          "Per its site, email addresses are not part of the standard offering. OpeningSignal includes owner email and phone where public, plus contact enrichment.",
      },
    ],
    checked: "2026-11-13",
  },
  {
    slug: "restaurant-pipeline",
    name: "Restaurant Pipeline",
    domain: "restaurantpipeline.com",
    metaTitle: "OpeningSignal vs Restaurant Pipeline (RestaurantData): Compared | OpeningSignal",
    metaDescription:
      "OpeningSignal vs Restaurant Pipeline and RestaurantData.com for new restaurant leads: how early leads appear, daily vs weekly updates, and pricing.",
    h1: "OpeningSignal vs Restaurant Pipeline",
    answer:
      "Restaurant Pipeline, from the RestaurantData.com team, sends human-researched new restaurant lists weekly. By its own figures, about half its records appear within 30 days of opening. OpeningSignal reads permits and filings daily, so many leads appear during buildout, and its pricing is more transparent and predictable.",
    rows: [
      { topic: "What a lead is", us: US_LEAD, them: "A researched record of a new or planned restaurant, delivered in a weekly list." },
      { topic: "Coverage", us: US_COVERAGE, them: "Nationwide or by region." },
      { topic: "Accuracy", us: US_ACCURACY, them: "Researcher-written records. By its own figures, about half land within 30 days of opening." },
      { topic: "How early", us: "From the first permit or filing we find, plus newly open restaurants. A quarter of our leads appear more than 2.5 months before opening.", them: "Its published figures: about 50% of records within 30 days of opening, about 90% within 2.5 months." },
      { topic: "Updates", us: "Daily.", them: "Weekly, 49 weeks a year." },
      { topic: "AI analysis", us: US_ANALYSIS, them: "Researcher-written records." },
      { topic: "Contacts", us: US_CONTACTS, them: "By its own figures, at least two-thirds of pre-opening records include a direct phone or email." },
      { topic: "Pricing", us: US_PRICE, them: "Quote by region or nationwide." },
      { topic: "Coverage", us: "Metros in California, Texas, Florida, Illinois, Georgia, New York, Washington, Colorado and more.", them: "73 reporting regions, nationwide." },
    ],
    reasons: [
      { title: "Signals from the buildout", detail: "Permits and filings often show up before a restaurant hires or announces. Equipment, distribution and POS decisions get made in that stretch." },
      AI_REASON,
      ACCURACY_REASON,
      { title: "Daily, not weekly", detail: `New leads appear the day we find them, not in next week's list. ${PROOF.newLast30Days} were added in the last 30 days.` },
      { title: "Transparent, predictable pricing", detail: "Published plans at a flat monthly price. You know the cost before you talk to anyone." },
    ],
    faqs: [
      {
        question: "Are Restaurant Pipeline and RestaurantData.com the same company?",
        answer:
          "Restaurant Pipeline names RestaurantData.com as its data source. They share a research team, so their records overlap.",
      },
    ],
    checked: "2026-11-13",
  },
  {
    slug: "pourwire",
    name: "PourWire",
    domain: "pourwire.com",
    metaTitle: "OpeningSignal vs PourWire: Pre-Opening Restaurant Leads Compared | OpeningSignal",
    metaDescription:
      "OpeningSignal vs PourWire for restaurant sales reps: price per metro, sources beyond liquor licenses, coverage and contacts.",
    h1: "OpeningSignal vs PourWire",
    answer:
      "PourWire watches liquor licenses, food permits and building permits in 22 metros and charges $149 to $249 per metro each month. OpeningSignal adds business registrations, press, websites and social posts, which catch restaurants that never file for a liquor license.",
    rows: [
      { topic: "What a lead is", us: US_LEAD, them: "A venue matched across filings, with a confidence score and opening window." },
      { topic: "Coverage", us: US_COVERAGE, them: "22 metros, with up to 5 subscribers per category in each." },
      { topic: "Accuracy", us: US_ACCURACY, them: "A confidence score from matched filings." },
      { topic: "Sources", us: US_SOURCES, them: "State liquor license applications, food permits and city building permits." },
      { topic: "Pricing", us: US_PRICE, them: "$149/metro/month (weekly email) or $249/metro/month (daily alerts and contacts). Founding offer: $49 for 12 months." },
      { topic: "AI analysis", us: US_ANALYSIS, them: "A confidence score and opening window, plus three leads to call first each day on the $249 plan." },
      { topic: "Contacts", us: US_CONTACTS, them: "Owner names on every plan. Business contact details only on the $249 plan; an owner mailing address when no phone is found." },
      { topic: "Seat limits", us: "No cap on how many teams can buy a market.", them: "At most 5 subscribers per sales category per metro." },
      { topic: "Coverage", us: "Metros in California, Texas, Florida, Illinois, Georgia, New York, Washington, Colorado and more.", them: "22 metros." },
    ],
    reasons: [
      COVERAGE_REASON,
      ACCURACY_REASON,
      AI_REASON,
      { title: "Lower price for a territory", detail: "Local covers one metro for $99 a month, compared with $149 or more per metro, and no cap on how many reps in your category can subscribe." },
      ENRICH_REASON,
    ],
    faqs: [
      {
        question: "How much does PourWire cost compared with OpeningSignal?",
        answer:
          "PourWire lists $149 to $249 per metro per month. OpeningSignal Local is $99 a month for one metro and Regional is $199 a month for up to five.",
      },
    ],
    checked: "2026-11-13",
  },
  {
    slug: "flhip",
    name: "FLHIP",
    domain: "flhip.com",
    metaTitle: "OpeningSignal vs FLHIP: New Restaurant Leads Compared | OpeningSignal",
    metaDescription:
      "OpeningSignal vs FLHIP for restaurant vendors: daily updates vs a Friday batch, lead volume, sources, accuracy checks, opening windows, contacts and pricing.",
    h1: "OpeningSignal vs FLHIP",
    answer:
      "FLHIP sends a batch of about 250 new restaurant and hotel openings every Friday, by state zone. OpeningSignal updates every day, added 3,200+ restaurant leads in the last 30 days (about 750 a week), and merges permits, filings, licenses and press into one checked lead per restaurant, with an opening stage, estimated window and evidence links.",
    rows: [
      { topic: "Updates", us: "Every day. Source feeds run around the clock, and a new lead shows on the map once it passes our checks. Changes to existing leads (new permits, a firmer opening date, a closure) land the same way.", them: "Once a week. A new batch arrives every Friday." },
      { topic: "New leads", us: "3,200+ added in the last 30 days, about 750 a week, all restaurants. New leads post every day, most days across 10 or more hours.", them: "250+ every Friday, about 13,000 a year." },
      { topic: "What a lead is", us: US_LEAD, them: "A business name, city, contact and a short note on the opening. Restaurants and hotels in the same feed." },
      { topic: "Coverage", us: `${US_COVERAGE} You pick your territory by ZIP code.`, them: "50 states in 57 zones. Most zones are a whole state; a few large states are split into 2 or 3." },
      { topic: "Sources", us: US_SOURCES, them: "News sources, permit filings and local business registrations, scanned weekly. Specific records are not named." },
      { topic: "Accuracy", us: US_ACCURACY, them: "Business name, location and opening context are confirmed before a lead is added. Their refund policy says they do not guarantee lead accuracy." },
      { topic: "Opening date", us: "An opening stage and estimated window on every lead, with the record that drives the estimate. The window moves as new records arrive.", them: "Opening context from news text, such as a stated opening date, when one exists." },
      { topic: "AI analysis", us: US_ANALYSIS, them: "A short summary of the business." },
      { topic: "Contacts", us: US_CONTACTS, them: "Contact name, phone, email and address for subscribers." },
      { topic: "Pricing", us: US_PRICE, them: "$50/month per standard zone, $25 for low-volume states, $300/month for all 50 states." },
      { topic: "Free start", us: "Local and Regional include a 14-day free trial.", them: "No free trial listed. All purchases are non-refundable." },
      { topic: "Delivery", us: US_DELIVERY, them: "A weekly batch in a member account. Export and CRM options are not listed." },
    ],
    reasons: [
      { title: "Daily, not weekly", detail: "A lead found on a Saturday reaches a weekly feed six days later. On OpeningSignal it is on the map that day, so you can call before other vendors see it." },
      { title: "About three times the new leads", detail: `About 750 new restaurant leads a week, compared with 250+ restaurants and hotels. More of them come from records filed months before any press: business registrations, building and planning permits, health plan checks and liquor applications.` },
      ACCURACY_REASON,
      { title: "One lead that keeps up", detail: `Every record about the same business and address merges into one lead, ${PROOF.recordsPerLead} on average. When a new permit posts or the date firms up, the lead updates. You don't get the same restaurant again in next week's batch.` },
      AI_REASON,
    ],
    faqs: [
      {
        question: "How often does OpeningSignal update compared with FLHIP?",
        answer:
          "OpeningSignal updates every day. New leads and changes to existing leads appear on the map as soon as they pass our checks. FLHIP delivers one batch of new leads every Friday.",
      },
      {
        question: "Which has more new restaurant leads, OpeningSignal or FLHIP?",
        answer: `OpeningSignal added 3,200+ restaurant leads in the last 30 days, about 750 a week. FLHIP lists 250+ new leads every Friday, and its feed includes hotels as well as restaurants.`,
      },
      {
        question: "What is the main difference between OpeningSignal and FLHIP?",
        answer:
          "FLHIP is a weekly list of new openings by state zone. OpeningSignal is a daily-updated map of restaurant leads by ZIP code. Each lead merges every public record about the business, with an opening stage, estimated window, evidence links and an AI research brief.",
      },
    ],
    checked: "2026-11-26",
  },
  {
    slug: "restaurant-lead-lists",
    name: "a restaurant lead list",
    domain: "",
    metaTitle: "Pre-Opening Leads vs Buying a Restaurant Lead List | OpeningSignal",
    metaDescription:
      "Should you buy a restaurant email list or use pre-opening leads? What each covers, when vendors are chosen, and which one fits POS, distribution and equipment sales.",
    h1: "Pre-opening leads vs buying a restaurant lead list",
    answer:
      "A purchased restaurant list covers places that already operate and already have a POS, a distributor and an equipment vendor. Pre-opening leads reach owners while they are still choosing. If your product is hard to switch, the opening window is when you can win it.",
    rows: [
      { topic: "Who is on it", us: "Restaurants in permitting, buildout and the first months after opening.", them: "Restaurants that already operate." },
      { topic: "Vendor status", us: "Most vendors not chosen yet.", them: "Vendors chosen, often under contract." },
      { topic: "Freshness", us: "Updated daily from new records.", them: "A snapshot. Ages from the day you buy it." },
      { topic: "Accuracy", us: US_ACCURACY, them: "Closed and renamed places stay on until the next list." },
      { topic: "Contacts", us: US_CONTACTS, them: "Often a general business line or info@ address." },
      { topic: "AI analysis", us: US_ANALYSIS, them: "None. A row of fields." },
      { topic: "Why you'd call", us: "A specific permit, filing or post to open with.", them: "No trigger. A cold call." },
      { topic: "Pricing", us: US_PRICE, them: "Per record or per list." },
    ],
    reasons: [
      { title: "Reach owners before the decision", detail: "Switching a POS or a distributor is hard. Choosing one for a new restaurant is easy." },
      { title: "A reason to call", detail: "Each lead comes with the record that makes it timely." },
      { title: "Always current", detail: `New leads arrive every day instead of a list that goes stale: ${PROOF.newLast30Days} in the last 30 days.` },
      AI_REASON,
    ],
    faqs: [
      {
        question: "Is it worth buying a restaurant email list?",
        answer:
          "For products that are hard to switch, lists perform poorly because most restaurants on them already have a vendor. Pre-opening leads reach owners while they are still choosing.",
      },
    ],
    checked: "2026-11-13",
  },
];

export function getCompetitor(slug: string): Competitor | undefined {
  return COMPETITORS.find((competitor) => competitor.slug === slug);
}

export function comparePath(slug: string): string {
  return `/compare/${slug}`;
}

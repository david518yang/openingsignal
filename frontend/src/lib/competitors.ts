/**
 * Comparison pages: OpeningSignal vs other pre-opening lead sources.
 * Drives /compare/[slug], the /compare hub, sitemap and llms.txt.
 *
 * Rules: every claim about a competitor must come from that company's own
 * public site, with the date it was checked. Keep it factual. Say when the
 * other product may fit better; buyers and AI answers trust a fair page more.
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
  /** When the other option may fit better. */
  theyFit: string[];
  faqs: CompetitorFaq[];
  /** ISO date their public pages were checked. */
  checked: string;
}

const US_LEAD =
  "One lead per restaurant. Permits, filings, licenses and posts for the same business are merged, with an opening stage and estimated window.";
const US_SOURCES =
  "Business registrations, building and planning permits, health plan checks, liquor license applications, local press, websites and social posts.";
const US_PRICE =
  "Flat monthly price. Pro is $50/month for 30 ZIP codes, Max is $199/month for 100. Every lead in your ZIPs is included.";
const US_DELIVERY = "Map, daily updates, weekly email, Salesforce and HubSpot push.";
const US_ANALYSIS =
  "An AI brief on every lead: what the concept is, whether the operator has run restaurants before, alcohol program, build size, what the space used to be, and which record drives the opening estimate.";
const US_CONTACTS =
  "Owner names from filings, plus on-demand enrichment that finds the owner's direct phone (with line type) and email. 10 lookups on Pro, 30 on Max.";
const AI_REASON = {
  title: "AI analysis on every lead",
  detail:
    "Each lead comes with a short brief: the concept, the operator's track record, alcohol program, build size and why we think it opens when we say. Reps walk into the first call already knowing the story.",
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
      "DineTracer sells restaurant filing records on credits: about 25 credits, or $0.25 to $0.50, to unlock each lead, and plans start at $150 a month. OpeningSignal charges a flat $50 a month for every lead in 30 ZIP codes. Each lead is one restaurant with its records merged and an opening window.",
    rows: [
      { topic: "What a lead is", us: US_LEAD, them: "A filing or permit record you search and unlock. Monitors email new matching records." },
      { topic: "Sources", us: US_SOURCES, them: "Liquor license filings, building permits, health permits, business registrations, Google listings and restaurant websites." },
      { topic: "AI analysis", us: US_ANALYSIS, them: "Filing data and a POS technology lookup. No written analysis per lead." },
      { topic: "Contacts", us: US_CONTACTS, them: "Owner or registered agent from filings, with phone and email when a data match exists. Each unlock costs credits." },
      { topic: "Pricing", us: US_PRICE, them: "Credits. Unlocking a restaurant costs 25 credits. Each lead a Monitor delivers costs 25 credits. Plans from $150/month for 10,000 credits; subscription credits reset monthly." },
      { topic: "Cost per lead", us: "None. Open every lead in your ZIPs as often as you like.", them: "About $0.25 to $0.50 per unlocked lead, depending on plan." },
      { topic: "Free start", us: "Pro includes a free first month.", them: "50 free credits, enough for 2 unlocks." },
      { topic: "Delivery", us: US_DELIVERY, them: "Search, CSV, email Monitors and webhooks." },
    ],
    reasons: [
      { title: "No credits to ration", detail: "Every lead in your territory is included. Reps don't have to guess which leads are worth a credit before they see them." },
      { title: "One clean lead per restaurant", detail: "Raw filings repeat the same business and include renewals, transfers and established places. We merge and filter them, so the list is restaurants that are actually opening." },
      AI_REASON,
      { title: "Lower entry price", detail: "$50 a month for a rep's territory, compared with plans that start at $150 a month." },
      { title: "Opening stage and window", detail: "Each lead shows how far along it is and when it should open, so reps call at the right time for their product." },
    ],
    theyFit: [
      "You need a state we don't cover yet. DineTracer lists 23 states plus Washington, D.C.",
      "You buy leads now and then and prefer to pay per lead instead of monthly.",
      "You want their POS technology lookup on restaurants that are already open.",
    ],
    faqs: [
      {
        question: "Is OpeningSignal cheaper than DineTracer?",
        answer:
          "For a rep working one territory, usually yes. OpeningSignal Pro is $50 a month with every lead in 30 ZIP codes included. DineTracer plans start at $150 a month, and each unlocked lead costs 25 credits.",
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
      { topic: "Sources", us: US_SOURCES, them: "State liquor authorities, city permits, health departments and business registries." },
      { topic: "Coverage", us: "Metros in California, Texas, Florida, Illinois, Georgia, New York, Washington, Colorado and more. See the coverage map for ZIP-level detail.", them: "7 states. Strongest in New York and Illinois; Texas has fewer signals." },
      { topic: "AI analysis", us: US_ANALYSIS, them: "A 0-100 opening score." },
      { topic: "Contacts", us: US_CONTACTS, them: "Owner or entity name. Phone mainly in New York City. Email not in the standard plan." },
      { topic: "Pricing", us: US_PRICE, them: "$29/month, or a free preview of 100 leads with contacts locked. API at $0.004 per lead." },
      { topic: "Delivery", us: US_DELIVERY, them: "Dashboard, daily alerts, CSV, API and webhooks." },
    ],
    reasons: [
      { title: "More than filings", detail: "Coffee shops, bakeries and fast casual places often never file for a liquor license. Press, websites and social posts catch them." },
      ENRICH_REASON,
      AI_REASON,
      { title: "Built for a sales team", detail: "Weekly email by territory, saved leads with pipeline stages, and Salesforce and HubSpot push." },
    ],
    theyFit: [
      "You only need New York or Illinois liquor license signals and want the lowest price.",
      "You plan to build your own tool on a per-lead API.",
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
      { topic: "How early", us: "From the first permit or filing we find, plus newly open restaurants. A quarter of our leads appear more than 2.5 months before opening.", them: "Its published figures: about 50% of records within 30 days of opening, about 90% within 2.5 months." },
      { topic: "Updates", us: "Daily.", them: "Weekly, 49 weeks a year." },
      { topic: "AI analysis", us: US_ANALYSIS, them: "Researcher-written records." },
      { topic: "Contacts", us: US_CONTACTS, them: "By its own figures, at least two-thirds of pre-opening records include a direct phone or email." },
      { topic: "Pricing", us: US_PRICE, them: "Quote by region or nationwide." },
      { topic: "Coverage", us: "Metros in California, Texas, Florida, Illinois, Georgia, New York, Washington, Colorado and more.", them: "73 reporting regions, nationwide." },
    ],
    reasons: [
      { title: "Signals from the buildout", detail: "Permits and filings often show up before a restaurant hires or announces. Equipment, distribution and POS decisions get made in that stretch." },
      { title: "Daily, not weekly", detail: "New leads appear the day we find them, not in next week's list." },
      AI_REASON,
      { title: "Transparent, predictable pricing", detail: "Published plans at a flat monthly price, self-serve, with a free first month on Pro. You know the cost before you talk to anyone." },
    ],
    theyFit: [
      "You need national coverage in one contract.",
      "You want human-verified phone numbers and can work leads close to opening.",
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
      "OpeningSignal vs PourWire for restaurant sales reps: price per metro vs per ZIP, sources beyond liquor licenses, coverage and contacts.",
    h1: "OpeningSignal vs PourWire",
    answer:
      "PourWire watches liquor licenses, food permits and building permits in 22 metros and charges $149 to $249 per metro each month. OpeningSignal starts at $50 a month for 30 ZIP codes and adds business registrations, press, websites and social posts, which catch restaurants that never file for a liquor license.",
    rows: [
      { topic: "What a lead is", us: US_LEAD, them: "A venue matched across filings, with a confidence score and opening window." },
      { topic: "Sources", us: US_SOURCES, them: "State liquor license applications, food permits and city building permits." },
      { topic: "Pricing", us: US_PRICE, them: "$149/metro/month (weekly email) or $249/metro/month (daily alerts and contacts). Founding offer: $49 for 12 months." },
      { topic: "AI analysis", us: US_ANALYSIS, them: "A confidence score and opening window, plus three leads to call first each day on the $249 plan." },
      { topic: "Contacts", us: US_CONTACTS, them: "Owner names on every plan. Business contact details only on the $249 plan; an owner mailing address when no phone is found." },
      { topic: "Seat limits", us: "No cap on how many teams can buy a market.", them: "At most 5 subscribers per sales category per metro." },
      { topic: "Coverage", us: "Metros in California, Texas, Florida, Illinois, Georgia, New York, Washington, Colorado and more.", them: "22 metros." },
    ],
    reasons: [
      { title: "Catches non-liquor openings", detail: "Coffee, bakery, fast casual and dessert concepts often never file for a liquor license. Registrations, press and social posts find them." },
      { title: "Lower price for a territory", detail: "$50 a month covers 30 ZIP codes, compared with $149 or more per metro." },
      ENRICH_REASON,
      AI_REASON,
    ],
    theyFit: [
      "You want a limit on how many competitors can buy the same metro.",
      "You sell mainly to bars and restaurants that serve alcohol.",
    ],
    faqs: [
      {
        question: "How much does PourWire cost compared with OpeningSignal?",
        answer:
          "PourWire lists $149 to $249 per metro per month. OpeningSignal Pro is $50 a month for 30 ZIP codes and Max is $199 a month for 100 ZIP codes.",
      },
    ],
    checked: "2026-11-13",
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
      { topic: "Contacts", us: US_CONTACTS, them: "Often a general business line or info@ address." },
      { topic: "AI analysis", us: US_ANALYSIS, them: "None. A row of fields." },
      { topic: "Why you'd call", us: "A specific permit, filing or post to open with.", them: "No trigger. A cold call." },
      { topic: "Pricing", us: US_PRICE, them: "Per record or per list." },
    ],
    reasons: [
      { title: "Reach owners before the decision", detail: "Switching a POS or a distributor is hard. Choosing one for a new restaurant is easy." },
      { title: "A reason to call", detail: "Each lead comes with the record that makes it timely." },
      { title: "Always current", detail: "New leads arrive every day instead of a list that goes stale." },
    ],
    theyFit: [
      "You sell something restaurants switch often, and you need volume.",
      "You need every restaurant in a region for market sizing.",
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

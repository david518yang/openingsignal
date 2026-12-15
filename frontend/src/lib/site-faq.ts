/**
 * Site FAQ. The landing and pricing FAQ shows the first three. The /faq page
 * shows all of them with FAQPage structured data. Answer first, plain words.
 */
export interface SiteFaq {
  question: string;
  answer: string;
}

export const LANDING_FAQS: SiteFaq[] = [
  {
    question: "How often is data updated?",
    answer:
      "Our data is updated daily. We monitor public records across supported markets, including business filings, health permits, liquor licenses, and building permits, to surface new restaurant leads as soon as they appear.",
  },
  {
    question: "What geographies do you cover?",
    answer:
      "Live coverage includes Los Angeles, Orange County, San Diego, the Bay Area, the Inland Empire, Dallas-Fort Worth, Houston, Austin, San Antonio, South Florida, Tampa Bay, Orlando, Chicago, Atlanta, New York City, Seattle and Denver. Nashville, Colorado Springs, Boulder and Fort Collins, the Chicago suburbs and other markets are expanding. Open Coverage for the ZIP-level map, each area's status and the markets coming next.",
  },
  {
    question: "Can I try it before committing?",
    answer:
      "Absolutely. Local and Regional include a 14-day free trial so you can see the quality of leads in your territory before committing.",
  },
];

export const SITE_FAQS: SiteFaq[] = [
  {
    question: "What is OpeningSignal?",
    answer:
      "OpeningSignal is a lead source for companies that sell to restaurants. It finds restaurants before they open from permits, business filings and liquor licenses, so POS, payments, distribution, equipment, payroll and marketing reps can reach owners before vendors are chosen.",
  },
  {
    question: "Where does the data come from?",
    answer:
      "Public records and public posts: business registrations and fictitious business names, building and planning permits, health department plan checks, liquor license applications, local press, restaurant websites and social posts. We match records about the same business and address into one lead.",
  },
  {
    question: "What does a lead include?",
    answer:
      "The restaurant name and address, an opening stage, an estimated opening window, an AI brief on the project and operator, links to every record we found, and owner contacts. Leads that already opened are marked newly open.",
  },
  {
    question: "What does the AI analysis on each lead tell me?",
    answer:
      "Each lead has a short brief: what the concept is, whether the operator has run restaurants before, the alcohol program, the build size, what the space used to be, and which record drives the opening estimate. It gives reps context for the first call.",
  },
  {
    question: "Can I get the owner's phone number and email?",
    answer:
      "Yes. Filings usually name the owner. Contact enrichment then looks up the owner's direct phone, with line type, and email. Local includes 10 lookups, Regional 50, and National 100.",
  },
  {
    question: "Do you find restaurants that don't serve alcohol?",
    answer:
      "Yes. Liquor licenses are one source of many. Coffee shops, bakeries and fast casual places often never file one, so we also read business registrations, permits, health plan checks, press and social posts.",
  },
  {
    question: "How much does OpeningSignal cost?",
    answer:
      "Local is $99 a month for one metro and 10 contact enrichments. Regional is $299 a month for one state or five metros, 50 enrichments and 100 leads a month in CSV exports. National is $499 a month for nationwide coverage, 100 enrichments and 250 leads a month in CSV exports. Enterprise pricing is custom and adds team access and CRM integrations. Every lead in your coverage is included; there are no per-lead credits.",
  },
  ...LANDING_FAQS,
  {
    question: "Can I send leads to my CRM?",
    answer:
      "Yes. Leads can be exported to Salesforce or HubSpot. Every plan also includes the map, daily updates and a weekly email of new leads in your territory.",
  },
  {
    question: "Who uses OpeningSignal?",
    answer:
      "Sales reps and managers at POS and payments companies, food and beverage distributors, alcohol distributors, equipment dealers, payroll providers, and online ordering and loyalty platforms.",
  },
  {
    question: "How is OpeningSignal different from DineTracer or a lead list?",
    answer:
      "DineTracer sells filing records on per-lead credits. A purchased lead list covers restaurants that already operate and already have vendors. OpeningSignal gives one merged lead per restaurant with an opening window, at a flat monthly price. See the comparison pages for details.",
  },
];

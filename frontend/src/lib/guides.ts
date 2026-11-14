/**
 * Guides for sales reps who prospect new restaurants. Drives /guides/[slug],
 * the /guides hub, sitemap and llms.txt.
 *
 * Copy rules: put the direct answer first (search and AI answers quote it),
 * write for a rep, not a diner. Show, don't tell: let real deals and data
 * (won-deals.ts, PROOF) make the point, and keep each paragraph to one or two
 * short sentences. Name record types, never the agencies we read them from.
 * No stock photos.
 */

import { PROOF } from "./competitors";
import { medianDaysLeadToWon, WON_DEALS } from "./won-deals";

export interface GuideSection {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
  /** Table: first row is the header. */
  table?: string[][];
  /** Show the records-vs-decisions chart. Labels to emphasize, or [] for all. */
  buyingWindow?: string[];
  /** Show the list of real won deals. */
  ledger?: boolean;
  /** Ids from won-deals.ts to tell start to finish. */
  deals?: string[];
}

export interface GuideFaq {
  question: string;
  answer: string;
}

export interface Guide {
  slug: string;
  /** Short name for lists. */
  label: string;
  metaTitle: string;
  metaDescription: string;
  h1: string;
  /** Direct answer, 40-70 words. Shown first. */
  answer: string;
  sections: GuideSection[];
  faqs: GuideFaq[];
  /** ISO date the content was last reviewed. */
  updated: string;
}

const MEDIAN = medianDaysLeadToWon();
const DEALS = WON_DEALS.length;

export const GUIDES: Guide[] = [
  {
    slug: "pre-opening-restaurant-leads",
    label: "Pre-opening restaurant leads",
    metaTitle: "Pre-Opening Restaurant Leads: Sources, Timing and Real Won Deals | OpeningSignal",
    metaDescription:
      "Pre-opening restaurant leads come from plan reviews, permits, filings and liquor licenses before a restaurant opens. Which records win deals, with real examples from Toast and Square reps.",
    h1: "Pre-opening restaurant leads",
    answer: `A pre-opening restaurant lead is a restaurant that has filed a plan review, permit, business registration or liquor license but has not opened. In ${DEALS} OpeningSignal deals, Toast and Square reps won the account a median ${MEDIAN} days after the lead appeared. Every one was won before opening day.`,
    sections: [
      {
        heading: `${DEALS} deals, start to finish`,
        ledger: true,
      },
      {
        heading: "The records that matter",
        table: [
          ["Record", "What it tells you"],
          ["Health plan review", "A kitchen is being built to code. Often lists the applicant's phone and email."],
          ["Building or planning permit", "A buildout at a real address. Planning cases can show alcohol plans early."],
          ["Business registration", "A new company and often the owner. Earliest, and the weakest proof of a storefront."],
          ["Liquor license application", "Lands 2 to 4 months out. Misses most coffee, bakery and fast casual openings."],
          ["City coming-soon list", "New businesses the city knows are on the way."],
          ["Press, social and job posts", "The concept, the brand and a target date."],
        ],
      },
      {
        heading: "One plan check, two accounts",
        deals: ["la-mesa-ice-cream"],
      },
      {
        heading: "When to reach out",
        buyingWindow: [],
      },
      {
        heading: "How to judge a lead source",
        bullets: [
          "Does it read health plan reviews? They started 4 of our 7 won deals.",
          "One lead per restaurant, not one per filing.",
          "Renewals, transfers and established restaurants removed.",
          "An opening stage and estimated window.",
          "Links to every record behind the lead.",
          "The owner's direct phone and email, not info@.",
          "A flat price, so reps never ration leads.",
        ],
      },
      {
        heading: "How OpeningSignal builds these leads",
        paragraphs: [
          `${PROOF.sourceFeeds} source feeds, read daily. ${PROOF.leads} leads in ${PROOF.states} states, ${PROOF.newLast30Days} of them added in the last 30 days.`,
          "AI agents merge each restaurant's records into one lead, write a brief on the concept and operator, and re-check it against live sources until it opens.",
          "One flat monthly price per set of ZIP codes. Weekly email, map, and Salesforce or HubSpot export.",
        ],
      },
    ],
    faqs: [
      {
        question: "Do pre-opening restaurant leads actually close?",
        answer: `Yes. In ${DEALS} deals Toast and Square reps won from OpeningSignal leads, the median time from lead to won was ${MEDIAN} days. Every deal was won before the restaurant opened.`,
      },
      {
        question: "How early can you find a restaurant before it opens?",
        answer:
          "Business registrations and permits: 6 to 12 months before opening. Health plan reviews: 2 to 5 months. Liquor license applications: 2 to 4 months. Fast builds can surface only weeks ahead.",
      },
      {
        question: "Are pre-opening leads better than a restaurant lead list?",
        answer:
          "They solve a different problem. A lead list covers restaurants that already have vendors. Pre-opening leads reach owners before vendors are chosen.",
      },
      {
        question: "Do pre-opening leads include owner contact information?",
        answer:
          "Often. Filings usually name the owner, and some plan reviews list a phone and email. OpeningSignal adds the owner's direct phone and email when they are public.",
      },
    ],
    updated: "2026-11-14",
  },
  {
    slug: "find-new-restaurants-before-they-open",
    label: "Find new restaurants before they open",
    metaTitle: "How to Find New Restaurants Before They Open (Sales Rep Guide) | OpeningSignal",
    metaDescription:
      "The records that reveal restaurants before they open: health plan reviews, building permits, liquor licenses, business filings, coming-soon lists and owner posts. With real deals each record started.",
    h1: "How to find new restaurants before they open",
    answer:
      "Watch the records a restaurant files before it opens: health plan reviews, building permits, liquor license applications and business registrations. Add city coming-soon lists and owner posts. Match them by address, then call the owner during buildout.",
    sections: [
      {
        heading: "1. Health plan reviews",
        paragraphs: [
          "A kitchen's plans get reviewed before it is built. New applications only; remodels at open restaurants look the same.",
        ],
        deals: ["delray-beach-bar"],
      },
      {
        heading: "2. Building and planning permits",
        paragraphs: [
          "Look for restaurant, hood, grease interceptor or change of use at a retail address. A finaled permit is late for equipment and on time for POS.",
        ],
        deals: ["sherman-oaks-sushi"],
      },
      {
        heading: "3. Liquor license applications",
        paragraphs: [
          "New original applications for an eating place, 2 to 4 months before opening. Skip renewals and transfers. Coffee shops, bakeries and fast casual places rarely file one.",
        ],
      },
      {
        heading: "4. Business name filings",
        paragraphs: [
          "The earliest record and the noisiest. Names with grill, kitchen, cafe, taqueria or bar stand out. Confirm with a second record before you call.",
        ],
      },
      {
        heading: "5. City coming-soon lists",
        paragraphs: ["A few cities list new businesses with names and addresses. Short, current, and mostly ignored."],
        deals: ["burbank-cafe"],
      },
      {
        heading: "6. Press, social and job posts",
        paragraphs: [
          "Coming-soon posts name the brand, the concept and a target date. A wave of hiring posts means opening is weeks away.",
        ],
        deals: ["burbank-patisserie"],
      },
      {
        heading: "By hand vs. OpeningSignal",
        table: [
          ["By hand", "With OpeningSignal"],
          ["Check every agency in every city each week", `${PROOF.sourceFeeds} source feeds read daily for your ZIPs`],
          ["Match records by address yourself", "One lead per restaurant, every record linked"],
          ["Guess which filings are real openings", "AI agents remove closed, established and refiled ones"],
          ["Guess how close it is to opening", "Opening stage and estimated window"],
          ["Look up the owner separately", "Owner's direct phone and email where public"],
          ["Keep a spreadsheet", "Map, weekly email, Salesforce and HubSpot export"],
        ],
      },
    ],
    faqs: [
      {
        question: "Why are health plan reviews good restaurant leads?",
        answer:
          "They prove a kitchen is going into a real address, 2 to 5 months before opening, and some list the applicant's phone and email. They started 4 of OpeningSignal's 7 published won deals.",
      },
      {
        question: "Are liquor license applications enough to find new restaurants?",
        answer:
          "No. Coffee shops, bakeries and fast casual places often never file one. None of OpeningSignal's 7 published won deals started from a liquor license.",
      },
      {
        question: "Is a DBA or fictitious business name filing a real restaurant lead?",
        answer:
          "It is an early hint. Many never open. Confirm it with a plan review, permit, liquor license or public post at a real address first.",
      },
      {
        question: "How much time does manual prospecting take?",
        answer:
          "Several hours a week for one metro, and more with every city you add.",
      },
    ],
    updated: "2026-11-14",
  },
  {
    slug: "sell-to-new-restaurants",
    label: "Sell to new restaurants before they open",
    metaTitle: "How to Sell to New Restaurants Before They Open | OpeningSignal",
    metaDescription:
      "How POS, payments, distribution and equipment reps win new restaurants: who decides, when they decide, what to say first, and how fast real Toast and Square deals moved.",
    h1: "How to sell to new restaurants before they open",
    answer: `Reach the owner during buildout, before the vendor decision. Open with a fact about their project, such as the plan review or permit. In ${DEALS} OpeningSignal deals, reps won the account a median ${MEDIAN} days after the lead appeared.`,
    sections: [
      {
        heading: "Who decides",
        bullets: [
          "Independents: the owner, sometimes with a chef or partner.",
          "Small local chains: the owner or an operations lead. One win can bring the next location.",
          "Restaurant groups: operations or purchasing.",
          "Franchise units: the franchisee picks some vendors; the brand mandates others.",
        ],
      },
      {
        heading: "Timing by product",
        table: [
          ["Product", "When the decision happens"],
          ["Kitchen equipment", "3-5 months before opening"],
          ["Food and beverage distribution", "2-4 months before"],
          ["Alcohol", "2-5 months before"],
          ["POS and payments", "6-10 weeks before"],
          ["Payroll and HR", "4-8 weeks before"],
          ["Online ordering", "Launch to 3 months after"],
          ["Loyalty and marketing", "2-6 months after"],
        ],
        buyingWindow: ["POS and payments", "Food distribution", "Kitchen equipment"],
      },
      {
        heading: "Speed wins",
        deals: ["burbank-cafe", "miami-burgers"],
      },
      {
        heading: "The first message",
        paragraphs: [
          "\"Saw your plan review go in last week. We can have POS installed and your staff trained before soft open. Worth 15 minutes Thursday?\"",
          "One record, one offer, one small ask.",
        ],
      },
      {
        heading: "Follow-up",
        bullets: [
          "Set a reminder for your product's decision window.",
          "Call again when a new record lands: a permit sign-off, an inspection, a hiring post.",
          "Ask about the next location and any sister concept.",
          "If they already chose a vendor, ask when the contract ends.",
        ],
      },
    ],
    faqs: [
      {
        question: "What is the best time to sell POS to a new restaurant?",
        answer:
          "6 to 10 weeks before opening, during buildout. In OpeningSignal deals, POS reps often won the account 3 to 6 weeks after the lead appeared.",
      },
      {
        question: "How do I find the owner of a restaurant that is not open yet?",
        answer:
          "Check the business registration, plan review, liquor license and permit applicant. These usually name the owner, and some plan reviews list a phone and email.",
      },
    ],
    updated: "2026-11-14",
  },
];

export function getGuide(slug: string): Guide | undefined {
  return GUIDES.find((guide) => guide.slug === slug);
}

export function guidePath(slug: string): string {
  return `/guides/${slug}`;
}

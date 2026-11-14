/**
 * Guides for sales reps who prospect new restaurants. Drives /guides/[slug],
 * the /guides hub, sitemap and llms.txt.
 *
 * Copy rules: put the direct answer first (search and AI answers quote it),
 * write for a rep, not a diner, name real agencies and records, and back
 * claims with our own data (won-deals.ts, PROOF). No stock photos.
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
  /** Show the table of real won deals. */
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
    answer: `A pre-opening restaurant lead is a restaurant that has filed a plan review, permit, business registration or liquor license but has not opened. Owners pick most vendors during buildout. In ${DEALS} real deals from OpeningSignal, Toast and Square reps marked the account won a median ${MEDIAN} days after the lead appeared, every one before opening day.`,
    sections: [
      {
        heading: `${DEALS} deals, start to finish`,
        paragraphs: [
          "These are real leads that customers marked won in OpeningSignal. We hid the restaurant names and addresses. Read the first-record column: the records that win deals are mostly the dull ones nobody else is watching.",
        ],
        ledger: true,
      },
      {
        heading: "The records that matter",
        paragraphs: [
          "No single record says a restaurant is coming. Each one shows a step, and each one is public somewhere. A good lead joins all of them for the same business and address.",
        ],
        table: [
          ["Record", "What it tells you", "Where to find it"],
          [
            "Health plan review or plan check",
            "A food facility is being built to code. The strongest early proof, and the filing often lists the applicant's phone and email.",
            "Florida DBPR plan reviews, San Diego County DEH, LA County Public Health",
          ],
          [
            "Building and planning permits",
            "Tenant improvement at a real address. Planning cases can show alcohol plans months ahead.",
            "City permit portals; Los Angeles Restaurant Beverage Program clearances",
          ],
          [
            "Business registration",
            "A new company and often the owner's name. The earliest record, and the weakest proof of a storefront.",
            "Secretary of State filings, county fictitious business names",
          ],
          [
            "Liquor license application",
            "The applicant and license type, 2 to 4 months before opening. Misses most coffee, bakery and fast casual openings.",
            "California ABC, Texas TABC, New York SLA, Florida DBPR",
          ],
          [
            "City \"coming soon\" lists",
            "New businesses a city knows are on the way.",
            "Economic development pages, such as the City of Burbank's",
          ],
          [
            "Press, Instagram and job posts",
            "The concept, the brand and a target date, usually from the owner.",
            "Local food press, \"coming soon\" bios, hospitality job boards",
          ],
        ],
      },
      {
        heading: "One plan check, two accounts",
        paragraphs: [
          "The longest deal in the table is also the best one. The lead sat in OpeningSignal for five months while the owners waited on permits. The rep stayed on it and closed the shop and its sister concept next door on the same day.",
        ],
        deals: ["la-mesa-ice-cream"],
      },
      {
        heading: "When to reach out",
        paragraphs: [
          "Timing depends on what you sell. Equipment and distribution get picked early, during kitchen design and menu tests. POS and payroll get picked 4 to 10 weeks before opening. Loyalty and marketing sell after launch. The records arrive in time for all of them if you watch the right ones.",
        ],
        buyingWindow: [],
      },
      {
        heading: "How to judge a lead source",
        bullets: [
          "Does it read plan reviews and plan checks? In our won deals they started more closed deals than any other record.",
          "One lead per restaurant. Raw filings repeat the same business many times. Someone has to merge them.",
          "New openings only. Renewals, ownership transfers and permits at established restaurants look like new leads in raw data. Ask how they are removed.",
          "An opening stage and estimated window, so you know whether to call this week or next quarter.",
          "Evidence links you can check, so you open a call with a fact.",
          "The owner's direct phone and email, not an info@ address.",
          "Pricing you can predict. Per-lead credits make reps ration which leads they open.",
        ],
      },
      {
        heading: "How OpeningSignal builds these leads",
        paragraphs: [
          `OpeningSignal reads ${PROOF.sourceFeeds} source feeds every day, from state plan reviews and city permit portals to local press and Instagram. Records about the same business and address become one lead with an opening stage, an estimated window and links to every record. Today that is ${PROOF.leads} leads in ${PROOF.states} states, with ${PROOF.newLast30Days} added in the last 30 days.`,
          `AI research agents write a brief on each lead: the concept, the operator's other locations, the alcohol program, the build size and why the opening estimate is what it is. They also re-check leads against live sources and remove the ones that are closed, long open, non-food or refiled. ${PROOF.removed} have been removed that way.`,
          "Plans are a flat monthly price for a set of ZIP codes, and every lead in them is included. Leads also arrive in a weekly email and can be pushed to Salesforce or HubSpot.",
        ],
      },
    ],
    faqs: [
      {
        question: "Do pre-opening restaurant leads actually close?",
        answer: `Yes. In ${DEALS} deals that Toast and Square reps marked won in OpeningSignal, the median time from lead to won was ${MEDIAN} days, and every deal was won before the restaurant opened.`,
      },
      {
        question: "How early can you find a restaurant before it opens?",
        answer:
          "Business registrations and permits can appear 6 to 12 months before opening. Health plan reviews usually land 2 to 5 months before. Liquor license applications land 2 to 4 months before. Fast builds can surface only weeks ahead.",
      },
      {
        question: "Are pre-opening leads better than a restaurant lead list?",
        answer:
          "They solve a different problem. A lead list covers restaurants that already operate and already have vendors. Pre-opening leads reach owners before vendors are chosen, which matters when your product is hard to switch, like POS, payroll or a distribution contract.",
      },
      {
        question: "Do pre-opening leads include owner contact information?",
        answer:
          "Often. Filings usually name the owner, and some plan reviews list the applicant's phone and email. OpeningSignal also runs enrichment that finds the owner's direct phone and email when they are public.",
      },
    ],
    updated: "2026-11-14",
  },
  {
    slug: "find-new-restaurants-before-they-open",
    label: "Find new restaurants before they open",
    metaTitle: "How to Find New Restaurants Before They Open (Sales Rep Guide) | OpeningSignal",
    metaDescription:
      "Where reps find restaurants before they open: Florida DBPR plan reviews, county plan checks, building permits, liquor licenses, business filings and city coming-soon lists. With real deals each record started.",
    h1: "How to find new restaurants before they open",
    answer:
      "Watch the records a restaurant must file before it opens: health plan reviews, building permits, liquor license applications and business registrations. Add city coming-soon lists and owner posts. Match them by address, then call the owner while the space is still being built. Plan reviews are the most underused of these.",
    sections: [
      {
        heading: "1. Health plan reviews and plan checks",
        paragraphs: [
          "Before a kitchen can be built, the health department reviews its plans. That review is the best early record a rep can watch. It proves a food business is going into a real space, and it lands months before the sign goes up.",
          "Florida's DBPR publishes a statewide file of food service plan reviews that anyone can download. Elsewhere it is county by county: San Diego County's Department of Environmental Health and LA County Public Health both list plan checks. Filter for new applications and skip remodels at restaurants you already know.",
        ],
        deals: ["delray-beach-bar"],
      },
      {
        heading: "2. Building and planning permits",
        paragraphs: [
          "City permit portals list tenant improvement permits. Search for restaurant, food service, hood, grease interceptor or change of use. A permit with a hood or grease trap at a retail address is a strong buildout signal. A permit that has just been finaled means the space is nearly done, which is late for equipment and right on time for POS.",
          "Planning cases come even earlier. In Los Angeles, a Restaurant Beverage Program clearance means a restaurant plans to serve alcohol, often before the liquor license is filed.",
        ],
        deals: ["sherman-oaks-sushi"],
      },
      {
        heading: "3. Liquor license applications",
        paragraphs: [
          "Most states post new applications on the alcohol regulator's site, such as California ABC, Texas TABC, the New York SLA and Florida DBPR. Filter to new original applications. Skip renewals and transfers at an existing address unless the business name changed.",
          "Read the license type. In California, a type 41 is beer and wine at a restaurant and a type 47 is a full bar at a restaurant. Both mean a kitchen is coming. Applications land 2 to 4 months before opening, but coffee shops, bakeries and fast casual places often never file one.",
        ],
      },
      {
        heading: "4. Business name filings",
        paragraphs: [
          "Secretary of State filings and county fictitious business name indexes show new companies, often with the owner's name. Search for words like grill, kitchen, cafe, taqueria, pizza, bakery or bar.",
          "This is the earliest record and the noisiest. Many filings never become a storefront. Treat it as a lead to confirm, not a lead to call.",
        ],
      },
      {
        heading: "5. City \"coming soon\" lists",
        paragraphs: [
          "A few cities post new businesses on their economic development site. Burbank keeps a coming-soon list with names and addresses. It is short, current and ignored by most reps. Check whether the cities in your territory have one.",
        ],
        deals: ["burbank-cafe"],
      },
      {
        heading: "6. Press, Instagram and job posts",
        paragraphs: [
          "Local food press, Instagram coming-soon bios and landlord announcements give the brand, the concept and a target date. They also tell you who is talking publicly, which makes a first message easier.",
          "Hiring posts come last. When a new restaurant posts for every role at once, it is weeks from opening. That is late for POS and distribution and on time for staffing and online ordering.",
        ],
        deals: ["burbank-patisserie"],
      },
      {
        heading: "Doing it by hand vs. using a tool",
        table: [
          ["By hand", "With OpeningSignal"],
          ["Check a portal per agency per city every week", `${PROOF.sourceFeeds} source feeds read daily for your ZIPs`],
          ["Match records by address yourself", "One lead per restaurant, with every record linked"],
          ["Guess which filings are real openings", `AI agents remove closed, established and refiled ones (${PROOF.removed} so far)`],
          ["Guess how close it is to opening", "Opening stage and estimated window"],
          ["Look up the owner separately", "Owner's direct phone and email where public"],
          ["Read every filing to judge it", "AI brief on the concept, operator and timing"],
          ["Keep a spreadsheet", "Map, weekly email, Salesforce and HubSpot push"],
        ],
      },
    ],
    faqs: [
      {
        question: "Where can I find health plan reviews for new restaurants?",
        answer:
          "Florida's DBPR publishes a statewide file of food service plan reviews. In other states, check the county environmental health or public health department, such as San Diego County DEH or LA County Public Health. Look for new applications, not remodels.",
      },
      {
        question: "Where can I look up new liquor license applications?",
        answer:
          "On your state's alcohol regulator site: California ABC, Texas TABC, the New York SLA or Florida DBPR. Filter for new or original applications in your cities.",
      },
      {
        question: "Is a DBA or fictitious business name filing a real restaurant lead?",
        answer:
          "It is an early hint. Many new business names never open a location. Confirm it with a plan review, permit, liquor license or public post at a real address before you spend time on it.",
      },
      {
        question: "How much time does manual prospecting take?",
        answer:
          "For one metro, expect several hours a week to check each portal, match records and find owners. It grows with every city and county in your territory, which is why most teams use a lead source.",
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
    answer: `Reach the owner during buildout, before the vendor decision is made. Open with a specific fact about their project, such as the plan review or permit. Move fast: in ${DEALS} real deals from OpeningSignal, reps marked the account won a median ${MEDIAN} days after the lead appeared.`,
    sections: [
      {
        heading: "Who makes the decision",
        bullets: [
          "Independent restaurants: the owner, sometimes with a chef or partner. Filings usually name them.",
          "Small local chains: the owner or an operations lead. One relationship can cover the next location and the sister concept.",
          "Restaurant groups: an operations or purchasing lead. One win can mean several locations.",
          "Franchise units: the franchisee picks some vendors and the brand mandates others. Ask which.",
        ],
      },
      {
        heading: "Timing by product",
        table: [
          ["Product", "When the decision happens"],
          ["Kitchen equipment", "3-5 months before opening, during kitchen design"],
          ["Food and beverage distribution", "2-4 months before, during menu tests"],
          ["Alcohol", "2-5 months before, after the license application"],
          ["POS and payments", "6-10 weeks before, during buildout"],
          ["Payroll and HR", "4-8 weeks before, when hiring starts"],
          ["Online ordering", "Before launch to 3 months after"],
          ["Loyalty and marketing", "2-6 months after opening"],
        ],
        buyingWindow: ["POS and payments", "Food distribution", "Kitchen equipment"],
      },
      {
        heading: "Speed wins",
        paragraphs: [
          "The fastest deal we have on record closed four days after the lead appeared. The café was on the city's coming-soon list and a month from opening. Most POS deals in our data were won 3 to 6 weeks after the lead appeared, well inside the buildout.",
        ],
        deals: ["burbank-cafe", "miami-burgers"],
      },
      {
        heading: "The first message",
        paragraphs: [
          "Lead with what you know: \"Saw your plan review go in with the state last week.\" It shows you did the work, and it is true. Then make one offer tied to their opening, such as hardware in before soft open or a tasting before the menu is final.",
          "Keep it short. Owners in buildout are busy with contractors and inspections. One record, one offer, one small ask.",
        ],
      },
      {
        heading: "Follow-up",
        bullets: [
          "Log the estimated opening window and set a reminder for your product's decision window.",
          "Follow up when a new record lands, such as a permit sign-off, a health inspection or a hiring post. Each one is a reason to call.",
          "Ask about the next location and any sister concept. In one of our deals, the rep closed both shops on the same day.",
          "If they already chose a vendor, ask when the contract ends.",
        ],
      },
    ],
    faqs: [
      {
        question: "What is the best time to sell POS to a new restaurant?",
        answer:
          "Usually 6 to 10 weeks before opening, while the owner is in buildout and before a processor bundles a POS into the merchant account. In real OpeningSignal deals, POS reps were often marked won 3 to 6 weeks after the lead appeared.",
      },
      {
        question: "How do I find the owner of a restaurant that is not open yet?",
        answer:
          "Check the business registration, the plan review, the liquor license application and the permit applicant. These usually name the owner or the company, and some plan reviews list a phone and email. Then match the name to a public phone or email.",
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

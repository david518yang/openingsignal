/**
 * Guides for sales reps who prospect new restaurants. Drives /guides/[slug],
 * the /guides hub, sitemap and llms.txt.
 *
 * Copy rules: put the direct answer first (search and AI answers quote it),
 * write for a rep, not a diner, and claim only what is true of public records
 * and of the product.
 */

import type { GuidePhotoId } from "./guide-photos";

export interface GuidePhotoRef {
  id: GuidePhotoId;
  /** Say what the photo shows and why it matters to a rep. */
  caption: string;
}

export interface GuideSection {
  heading: string;
  /** Real photo shown after the paragraphs. */
  photo?: GuidePhotoRef;
  /** Show the records-vs-decisions chart. Labels to emphasize, or [] for all. */
  buyingWindow?: string[];
  /** Industry slug whose sample lead to show with notes. */
  leadExample?: string;
  paragraphs?: string[];
  bullets?: string[];
  /** Two-column table: first row is the header. */
  table?: string[][];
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
  /** Photo under the intro. */
  hero?: GuidePhotoRef;
  sections: GuideSection[];
  faqs: GuideFaq[];
  /** ISO date the content was last reviewed. */
  updated: string;
}

export const GUIDES: Guide[] = [
  {
    slug: "pre-opening-restaurant-leads",
    label: "Pre-opening restaurant leads",
    metaTitle: "Pre-Opening Restaurant Leads: What They Are and Where to Get Them | OpeningSignal",
    metaDescription:
      "Pre-opening restaurant leads are restaurants found from permits, filings and liquor licenses before they open. Where they come from, when to call, and how to judge a source.",
    h1: "Pre-opening restaurant leads",
    answer:
      "A pre-opening restaurant lead is a restaurant that has filed for permits, a business name or a liquor license but has not opened yet. Owners pick most vendors during buildout. A rep who calls then competes with fewer vendors than one who walks in after opening day.",
    hero: {
      id: "liquorNotice",
      caption:
        "A liquor license notice in a window in Sonoma, California, July 2023. It names the applicant, the license type and the address, and it stays posted for 30 days. It is a public record of a buying decision that has not happened yet.",
    },
    sections: [
      {
        heading: "Where the signals come from",
        paragraphs: [
          "No single record says a restaurant is coming. Each public record shows one step. A good lead joins several of them for the same business and address.",
          "The early records are the quiet ones. A fictitious business name sits in a county index. A plan check sits in a health department queue. By the time a sign goes up on the street, most of the vendor decisions are made.",
        ],
        photo: {
          id: "comingSoon",
          caption:
            "Trep's, New Orleans: a new building, a fresh patio and a coming-soon sign. This is the stage most reps notice. The permits for this building were filed months before the sign.",
        },
        table: [
          ["Record", "What it tells you"],
          ["Business registration (LLC, DBA or fictitious business name)", "A new business and often the owner's name. Earliest signal, weakest proof of a storefront."],
          ["Building and planning permits", "Tenant improvement work at a real address. Shows the buildout is underway."],
          ["Health department plan check", "A food facility is being built to code. Strong proof it is a restaurant."],
          ["Liquor license application", "A posted application with the applicant name, often 2 to 4 months before opening."],
          ["Press, website and social posts", "The concept, the brand name and a target date, often from the owner."],
        ],
      },
      {
        heading: "When to reach out",
        paragraphs: [
          "Timing depends on what you sell. Equipment and food distribution decisions come early, during kitchen design and menu tests. POS and payroll get chosen 4 to 10 weeks before opening. Loyalty and marketing tools sell after launch.",
        ],
        buyingWindow: [],
        bullets: [
          "3-5 months before: equipment, hoods and smallwares",
          "2-4 months before: food and beverage distributors",
          "2-5 months before: alcohol distributors, once the license is filed",
          "6-10 weeks before: POS and payments",
          "4-8 weeks before: payroll and HR",
          "Opening to 6 months after: online ordering, loyalty and marketing",
        ],
      },
      {
        heading: "How to judge a lead source",
        bullets: [
          "One lead per restaurant. Raw filings repeat the same business many times. Someone has to merge them.",
          "New openings only. Renewals, ownership transfers and permits at established restaurants look like new leads in raw data.",
          "An opening stage and estimated window, so you know whether to call this week or next quarter.",
          "Evidence links you can check, so you can open a call with a fact.",
          "The owner's direct phone and email, not a generic info@ address. Filings name the owner; a good source finds how to reach them.",
          "Context on each lead: who the operator is, what they are building and why the opening estimate is what it is.",
          "Sources beyond liquor licenses. Coffee shops, bakeries and fast casual places often never file one.",
          "Pricing you can predict. Per-lead credits make reps ration which leads they open.",
        ],
      },
      {
        heading: "How OpeningSignal builds these leads",
        paragraphs: [
          "OpeningSignal reads business registrations, building and planning permits, health plan checks, liquor license applications, local press, websites and social posts every day. It matches records about the same business and address into one lead with an opening stage, an estimated opening window and evidence links. An AI brief on each lead covers the concept, the operator's track record and the timing call, and contact enrichment finds the owner's direct phone and email.",
          "Plans are a flat monthly price for a set of ZIP codes. Every lead in your ZIPs is included. Leads also arrive in a weekly email and can be pushed to Salesforce or HubSpot.",
        ],
        leadExample: "point-of-sale",
      },
    ],
    faqs: [
      {
        question: "How early can you find a restaurant before it opens?",
        answer:
          "Business registrations and permits can appear 6 to 12 months before opening. Liquor license applications usually appear 2 to 4 months before. Many fast-moving openings surface only weeks before, so a good source also tracks newly opened restaurants.",
      },
      {
        question: "Are pre-opening leads better than a restaurant lead list?",
        answer:
          "They solve a different problem. A lead list covers restaurants that already operate and already have vendors. Pre-opening leads reach owners before vendors are chosen, which helps when your product is hard to switch, like POS, payroll or a distribution contract.",
      },
      {
        question: "Do pre-opening leads include owner contact information?",
        answer:
          "Often, not always. Filings usually name the owner or the registered agent. Phone and email come from matching that name to other public sources. A new independent restaurant may have a name and address but no public contact yet.",
      },
    ],
    updated: "2026-11-13",
  },
  {
    slug: "find-new-restaurants-before-they-open",
    label: "Find new restaurants before they open",
    metaTitle: "How to Find New Restaurants Before They Open (Sales Rep Guide) | OpeningSignal",
    metaDescription:
      "Step-by-step: find restaurants before they open with liquor license lookups, DBA and fictitious business name searches, building permits and health plan checks.",
    h1: "How to find new restaurants before they open",
    answer:
      "Check four public records for your territory every week: new liquor license applications, new DBA or fictitious business name filings, building permits for restaurant tenant improvements, and health department plan checks. Match them by address, then call the owner while the space is still under construction.",
    hero: {
      id: "comingSoon",
      caption:
        "A coming-soon sign at a new build in New Orleans. If you find a restaurant here, so does every other rep who drives by. The records below find it earlier.",
    },
    sections: [
      {
        heading: "1. Liquor license applications",
        paragraphs: [
          "Most states post new applications on the alcohol regulator's website, such as California ABC, Texas TABC, the New York SLA and Florida DBPR. Search by city or ZIP and filter to new original applications. Skip renewals and transfers at an existing address unless the business name changed.",
          "Applications name the applicant and the premises address. They usually land 2 to 4 months before opening. In California the applicant must also post a notice at the premises for 30 days, so the same record is on the window and in the database.",
        ],
        photo: {
          id: "liquorNotice",
          caption:
            "The window notice for a California ABC application. Read the license type: a type 41 is beer and wine at a restaurant, and a type 47 is a full bar at a restaurant. Both mean a kitchen is coming.",
        },
      },
      {
        heading: "2. DBA and fictitious business name filings",
        paragraphs: [
          "County clerks record new business names. Search the county DBA or fictitious business name index for words like grill, kitchen, cafe, taqueria, pizza, bakery or bar. A filing gives you the owner's name and often a home or business address.",
          "This is the earliest signal and the noisiest. Many filings never become a storefront. Treat it as a lead to confirm, not a lead to call.",
        ],
      },
      {
        heading: "3. Building permits",
        paragraphs: [
          "City permit portals list tenant improvement permits. Search for restaurant, food service, hood, grease interceptor or change of use to restaurant. A permit at a retail address with a hood or grease trap is a strong buildout signal.",
        ],
      },
      {
        heading: "4. Health department plan checks",
        paragraphs: [
          "Before a restaurant can open, the county health department reviews its kitchen plans. Some counties publish plan check or pre-opening inspection lists. A plan check means a food facility is being built at that address.",
        ],
      },
      {
        heading: "5. Press and social posts",
        paragraphs: [
          "Local food press, Instagram coming-soon posts and landlord announcements give the brand name, the concept and a target date. They also tell you who is talking publicly, which makes a first message easier.",
          "Hiring posts come last. When a new restaurant posts for every role at once, it is weeks from opening. For POS, payroll and distribution, that is late. For uniforms, staffing and online ordering, it is on time.",
        ],
        photo: {
          id: "nowHiring",
          caption:
            "\"Now hiring all positions\" on a restaurant sign. A full hiring push usually starts 4 to 8 weeks before opening, after the big vendor contracts are signed.",
        },
      },
      {
        heading: "Doing it by hand vs. using a tool",
        table: [
          ["By hand", "With OpeningSignal"],
          ["Check 4+ portals per city every week", "All sources read daily for your ZIPs"],
          ["Match records by address yourself", "One lead per restaurant, with every record attached"],
          ["Guess how close it is to opening", "Opening stage and estimated window"],
          ["Look up the owner separately", "Owner's direct phone and email where public"],
          ["Read every filing to judge it", "AI brief on the concept, operator and timing"],
          ["Keep a spreadsheet", "Map, weekly email, Salesforce and HubSpot push"],
        ],
      },
    ],
    faqs: [
      {
        question: "Where can I look up new liquor license applications?",
        answer:
          "On your state's alcohol regulator website. Examples: California ABC license query system, Texas TABC public inquiry, New York SLA public license query, Florida DBPR license search. Filter for new or original applications in your cities.",
      },
      {
        question: "Is a DBA or fictitious business name filing a real restaurant lead?",
        answer:
          "It is an early hint. Many new business names never open a location. Confirm it with a permit, a health plan check, a liquor license or a public post at a real address before you spend time on it.",
      },
      {
        question: "How much time does manual prospecting take?",
        answer:
          "For one metro, expect several hours a week to check each portal, match records and find owners. The work grows with every city in your territory, which is why most teams use a lead source.",
      },
    ],
    updated: "2026-11-13",
  },
  {
    slug: "sell-to-new-restaurants",
    label: "Sell to new restaurants before they open",
    metaTitle: "How to Sell to New Restaurants Before They Open | OpeningSignal",
    metaDescription:
      "How POS, payments, distribution and equipment reps win new restaurants: who decides, when they decide, and what to say on the first call.",
    h1: "How to sell to new restaurants before they open",
    answer:
      "Reach the owner during buildout, before the vendor decision is made. Open with a specific fact about their project, such as the permit or the license filing. Offer to help with their opening date, not a demo. Follow up as the opening gets closer.",
    hero: {
      id: "distributorDelivery",
      caption:
        "A distributor's pallet on the curb. By the first delivery, the account was won months earlier, during menu tests. The rep who won it called before the building had a sign.",
    },
    sections: [
      {
        heading: "Who makes the decision",
        bullets: [
          "Independent restaurants: the owner, sometimes with a chef or partner. Filings usually name them.",
          "Restaurant groups: an operations or purchasing lead. One win can mean several locations.",
          "Franchise units: the franchisee picks some vendors, the brand mandates others. Ask which.",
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
        heading: "The first message",
        paragraphs: [
          "Lead with what you know: \"I saw the liquor license filing for your space on Main Street.\" It shows you did the work, and it is true. Then make one offer tied to their opening, such as hardware delivered before soft open, or a tasting before the menu is final.",
          "Keep it short. Owners in buildout are busy with contractors and inspections.",
          "A message that works: \"Saw the plan check go through for your kitchen on Divisadero. Congrats. We set up POS for three Thai places in NoPa and the Haight last year, hardware in by soft open. Worth 10 minutes before you pick?\" It names the record, shows you know the neighborhood and asks for one small thing.",
        ],
        leadExample: "point-of-sale",
      },
      {
        heading: "Follow-up cadence",
        bullets: [
          "Log the estimated opening window and set a reminder for your product's decision window.",
          "Follow up when a new signal appears, such as a health inspection or a hiring post. Each one is a reason to call.",
          "If they already chose a vendor, ask when the contract ends and note their next location.",
        ],
        photo: {
          id: "grandOpening",
          caption:
            "A grand opening banner in Eugene, Oregon. If this is when you first see a restaurant, the POS and distributor were picked 2 to 4 months ago. Log it for loyalty and marketing, and for the owner's next location.",
        },
      },
    ],
    faqs: [
      {
        question: "What is the best time to sell POS to a new restaurant?",
        answer:
          "Usually 6 to 10 weeks before opening, while the owner is in buildout and before a processor bundles a POS into the merchant account. Earlier contact works if you stay in touch until they are ready.",
      },
      {
        question: "How do I find the owner of a restaurant that is not open yet?",
        answer:
          "Check the business registration or DBA filing, the liquor license application and the permit applicant. These usually name the owner or the company. Then match that name to a public phone or email.",
      },
    ],
    updated: "2026-11-13",
  },
];

export function getGuide(slug: string): Guide | undefined {
  return GUIDES.find((guide) => guide.slug === slug);
}

export function guidePath(slug: string): string {
  return `/guides/${slug}`;
}

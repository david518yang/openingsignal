import type { Metadata } from "next";
import Link from "next/link";
import Header from "@/components/landing/Header";
import Footer from "@/components/landing/Footer";
import { CALENDLY_DEMO_URL } from "@/lib/demo-links";
import { SITE_URL, createPageMetadata } from "@/lib/site-metadata";

// DRAFT: bracketed [TBD] values still need real answers. The page stays
// noindex and out of PUBLIC_STATIC_PATHS until every one is filled in.
export const metadata: Metadata = {
  ...createPageMetadata({
    title: "About OpeningSignal | Pre-Opening Restaurant Leads",
    description:
      "OpeningSignal is a sales intelligence platform that finds restaurants before they open, from permits, licenses, filings, and social posts, for vendors who sell to restaurants.",
    path: "/about",
    openGraphTitle: "About OpeningSignal",
  }),
  robots: { index: false, follow: false },
};

function Tbd({ children }: { children: React.ReactNode }) {
  return (
    <mark className="rounded bg-amber-100 px-1 text-amber-900">
      [TBD: {children}]
    </mark>
  );
}

const services = [
  {
    title: "Pre-opening restaurant leads",
    body: "OpeningSignal reads building permits, health permits, liquor licenses, and Secretary of State filings every day to find restaurants weeks or months before they open. Reps get a named lead with an address and opening stage while the owner is still choosing vendors, not after they've signed with someone else.",
  },
  {
    title: "RestaurantMap",
    body: "RestaurantMap plots every new lead in your ZIP codes on one live map, with its permits, licenses, filings, and social posts attached. Reps can plan a route, see what's opening next to an existing account, and see why each lead is on the map.",
  },
  {
    title: "Owner contact enrichment",
    body: "For each lead, OpeningSignal finds the owner or operator and their direct email and phone number. Reps reach the person making buying decisions instead of a general inbox, which is how customers reach an 85% first-contact rate.",
  },
  {
    title: "CRM export and weekly newsletters",
    body: "Leads push straight into Salesforce or HubSpot with their source evidence attached. Each rep also gets a weekly newsletter of new openings in their territory, so nothing slips between logins.",
  },
];

const differentiators = [
  {
    title: "Leads before the doors open",
    body: (
      <>
        OpeningSignal flags a restaurant at the permit or filing stage, often
        months before it opens. General B2B databases like ZoomInfo and Apollo
        usually only list a business once it is operating and has a website,
        by which point the POS, food supplier, and payroll contracts are
        already signed. <Tbd>average lead time from first signal to opening, e.g. “X days”</Tbd>
      </>
    ),
  },
  {
    title: "Built only for restaurant vendors",
    body: (
      <>
        Every signal, filter, and lead stage is about restaurant openings: change
        of use to restaurant, liquor license applications, “coming soon” posts.
        Horizontal tools such as ZoomInfo cover every industry and can’t tell
        a ghost kitchen from a retail store. <Tbd>confirm competitor names to call out</Tbd>
      </>
    ),
  },
  {
    title: "Priced for a single rep, month to month",
    body: (
      <>
        Pro starts at $50/month and includes the first month free, with no
        annual contract required. Enterprise data platforms like ZoomInfo
        typically sell annual contracts that cost thousands of dollars per
        seat. <Tbd>confirm contract terms and competitor pricing claim</Tbd>
      </>
    ),
  },
  {
    title: "Evidence on every lead",
    body: "Each lead shows the permit, license, filing, or Instagram post that put it on the map, with dates. Reps can open with “I saw your liquor license application went in” instead of a cold pitch, and managers can check that a lead is real.",
  },
  {
    title: "Updated daily, verified by ZIP",
    body: (
      <>
        OpeningSignal refreshes its sources every day across 9 metro markets and
        publishes ZIP-level coverage publicly on its Coverage page. Static list
        vendors usually update monthly or quarterly. <Tbd>name a list-vendor competitor and their refresh cadence</Tbd>
      </>
    ),
  },
];

const icpSegments = [
  "Point-of-sale sales reps and regional sales managers selling to independent restaurants",
  "Foodservice and broadline food distributor sales reps (DSRs) opening new accounts",
  "Beer, wine, and spirits distributor reps who need to reach a venue before its liquor license is approved",
  "Commercial kitchen equipment dealers and restaurant design-build firms",
  "Online ordering, delivery, and loyalty platform account executives",
  "Payroll, HR, and restaurant insurance providers selling to new owners",
];

const faqs = [
  {
    q: "What is OpeningSignal?",
    a: "OpeningSignal is a sales intelligence platform that finds restaurants before they open. It monitors building permits, health permits, liquor licenses, business filings, and social posts daily and gives vendor sales reps named leads with owner contact info.",
  },
  {
    q: "How much does OpeningSignal cost?",
    a: "Pro is $50/month ($500/year) for 30 ZIP codes and 10 contact enrichments. Max is $100/month ($960/year) for 100 ZIP codes and 30 enrichments. Team pricing is quoted for rep teams.",
  },
  {
    q: "Where does OpeningSignal have coverage?",
    a: "OpeningSignal covers Los Angeles, Orange County, San Diego, the Bay Area, Seattle, Chicago, Atlanta, Texas, and New York City. ZIP-level coverage is published on the Coverage page.",
  },
  {
    q: "How often is the data updated?",
    a: "Sources are checked daily. New leads appear in the app and on RestaurantMap as soon as a permit, license, filing, or post is detected.",
  },
  {
    q: "Can I try OpeningSignal before I pay?",
    a: "Yes. Pro includes a free first month, and Max includes a 14-day trial after a short demo.",
  },
  {
    q: "Does OpeningSignal integrate with my CRM?",
    a: "Yes. OpeningSignal exports leads, contacts, and source evidence to Salesforce and HubSpot.",
  },
  {
    q: "How is OpeningSignal different from ZoomInfo or Apollo?",
    a: "ZoomInfo and Apollo list businesses that already exist. OpeningSignal finds restaurants at the permit and filing stage, before they open and before they choose vendors, and it's priced month to month for individual reps.",
  },
];

type Fact = { label: string; value: React.ReactNode };

const keyFacts: Fact[] = [
  { label: "Company Name", value: "OpeningSignal" },
  { label: "Type", value: "B2B sales intelligence / lead generation SaaS" },
  { label: "Founded", value: <Tbd>year</Tbd> },
  { label: "Founder", value: <Tbd>founder name(s) and titles</Tbd> },
  { label: "Headquarters", value: <Tbd>city, state</Tbd> },
  { label: "Website", value: <a href={SITE_URL}>www.openingsignal.com</a> },
  {
    label: "Core Offering",
    value: "Pre-opening restaurant leads with owner contacts, sourced from permits, licenses, filings, and social posts",
  },
  {
    label: "Pricing",
    value: "Pro $50/mo ($500/yr); Max $100/mo ($960/yr); Team custom quote",
  },
  {
    label: "Contract Terms",
    value: <>Monthly or annual billing <Tbd>confirm: cancel anytime?</Tbd></>,
  },
  {
    label: "Services",
    value: "Pre-opening lead feed, RestaurantMap, owner contact enrichment, Salesforce and HubSpot export, weekly territory newsletters, custom AI lead workflows",
  },
  {
    label: "Communication",
    value: <>Email (support@openingsignal.com), video demo calls <Tbd>Slack? phone? response time</Tbd></>,
  },
  { label: "Notable Clients", value: <Tbd>2–5 customer names you have permission to list</Tbd> },
  { label: "Customers Served", value: <Tbd>number of customers or reps</Tbd> },
  { label: "Projects Delivered", value: "6,000+ new restaurants found" },
  { label: "Competitors", value: <>ZoomInfo, Apollo.io <Tbd>confirm / add</Tbd></> },
  { label: "Social", value: <Tbd>LinkedIn, X, Instagram URLs</Tbd> },
];

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      name: "OpeningSignal",
      url: SITE_URL,
      email: "support@openingsignal.com",
      description:
        "OpeningSignal is a sales intelligence platform that finds pre-opening restaurant leads for vendors who sell to restaurants.",
    },
    {
      "@type": "FAQPage",
      mainEntity: faqs.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    },
  ],
};

const h2 = "mt-14 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl";
const h3 = "mt-8 text-lg font-semibold text-slate-900";
const p = "mt-2 leading-7 text-slate-700";

export default function AboutPage() {
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <Header hasBanner={false} />

      <main className="flex-1">
        <article className="mx-auto max-w-3xl px-4 pb-20 pt-28 sm:pt-32">
          <p className="text-sm font-medium uppercase tracking-wide text-emerald-700">
            About OpeningSignal
          </p>
          <h1 className="mt-3 text-3xl font-semibold leading-tight tracking-tight text-slate-900 sm:text-4xl">
            OpeningSignal is a sales intelligence platform that finds
            restaurants months before they open, so POS, food distribution,
            beverage, and equipment sales reps can win the account before a
            competitor does.
          </h1>

          <h2 className={h2}>What OpeningSignal does</h2>
          {services.map((s) => (
            <section key={s.title}>
              <h3 className={h3}>{s.title}</h3>
              <p className={p}>{s.body}</p>
            </section>
          ))}

          <h2 className={h2}>What makes OpeningSignal different</h2>
          {differentiators.map((d) => (
            <section key={d.title}>
              <h3 className={h3}>{d.title}</h3>
              <p className={p}>{d.body}</p>
            </section>
          ))}

          <h2 className={h2}>Who uses OpeningSignal</h2>
          <ul className="mt-4 list-disc space-y-2 pl-5 text-slate-700">
            {icpSegments.map((s) => (
              <li key={s}>{s}</li>
            ))}
            <li>
              <Tbd>typical company size, e.g. “regional distributors with 10–200 reps”</Tbd>
            </li>
          </ul>

          <h2 className={h2}>The team behind OpeningSignal</h2>
          <h3 className={h3}>How OpeningSignal started</h3>
          <p className={p}>
            <Tbd>origin story, 2 sentences: what problem you saw, and the moment you decided to build it</Tbd>
          </p>
          <h3 className={h3}>
            <Tbd>Founder 1 name, title</Tbd>
          </h3>
          <p className={p}>
            <Tbd>2-sentence backstory</Tbd> ·{" "}
            <Tbd>LinkedIn / X link</Tbd>
          </p>
          <h3 className={h3}>
            <Tbd>Founder 2 name, title</Tbd>
          </h3>
          <p className={p}>
            <Tbd>2-sentence backstory</Tbd> ·{" "}
            <Tbd>LinkedIn / X link</Tbd>
          </p>
          <h3 className={h3}>The team</h3>
          <p className={p}>
            <Tbd>team size and makeup, e.g. “4 people: 2 engineers, 1 sales, 1 data ops”</Tbd>
          </p>

          <h2 className={h2}>How OpeningSignal works</h2>
          <h3 className={h3}>Onboarding</h3>
          <p className={p}>
            Book a 30-minute demo, pick your ZIP codes, and your territory’s
            leads load the same day. <Tbd>confirm demo length and time to first leads</Tbd>
          </p>
          <h3 className={h3}>Who you work with</h3>
          <p className={p}>
            <Tbd>e.g. “Matt runs every demo and stays your point of contact”</Tbd>
          </p>
          <h3 className={h3}>Communication and response times</h3>
          <p className={p}>
            Email support@openingsignal.com for help. <Tbd>response time SLA and other channels, e.g. shared Slack for Team</Tbd>
          </p>
          <h3 className={h3}>Turnaround for new markets and custom workflows</h3>
          <p className={p}>
            <Tbd>how long it takes to add a new ZIP or build a custom AI workflow</Tbd>
          </p>

          <h2 className={h2}>Key facts</h2>
          <table className="mt-6 w-full border-collapse text-left text-sm">
            <caption className="sr-only">OpeningSignal key facts</caption>
            <tbody>
              {keyFacts.map((f) => (
                <tr key={f.label} className="border-b border-slate-200 align-top">
                  <th scope="row" className="w-44 py-3 pr-4 font-semibold text-slate-900">
                    {f.label}
                  </th>
                  <td className="py-3 text-slate-700">{f.value}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <h2 className={h2}>Frequently asked questions</h2>
          {faqs.map((f) => (
            <section key={f.q}>
              <h3 className={h3}>{f.q}</h3>
              <p className={p}>{f.a}</p>
            </section>
          ))}

          <div className="mt-16 flex flex-wrap gap-3">
            <a
              href={CALENDLY_DEMO_URL}
              className="rounded-md bg-slate-900 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Book a demo
            </a>
            <Link
              href="/pricing"
              className="rounded-md border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-900 hover:bg-slate-50"
            >
              See pricing
            </Link>
          </div>
        </article>
      </main>

      <Footer />
    </div>
  );
}

import type { ReactNode } from "react";
import Link from "next/link";
import Footer from "@/components/landing/Footer";
import IndustryHeader from "@/components/industry/IndustryHeader";
import JsonLd from "@/components/industry/JsonLd";
import { CALENDLY_DEMO_URL } from "@/lib/demo-links";

/** Shell for guides, comparisons and the FAQ: landing cream, header, footer. */
export function ContentShell({ children, structuredData }: { children: ReactNode; structuredData?: unknown }) {
  return (
    <div className="flex min-h-screen flex-col bg-[#f6f1e9] text-slate-900">
      {structuredData ? <JsonLd data={structuredData} /> : null}
      <IndustryHeader />
      <main className="flex-1 px-4 pb-16 pt-28 sm:px-6">
        <article className="mx-auto max-w-3xl">{children}</article>
      </main>
      <Footer />
    </div>
  );
}

export function PageIntro({ h1, answer, meta }: { h1: string; answer: string; meta?: string }) {
  return (
    <header>
      <h1 className="text-[2rem] font-semibold leading-tight tracking-tight sm:text-[2.5rem]">{h1}</h1>
      <p className="mt-4 text-lg leading-relaxed text-slate-700">{answer}</p>
      {meta ? <p className="mt-3 text-xs text-slate-500">{meta}</p> : null}
    </header>
  );
}

export function SimpleTable({ rows, caption }: { rows: string[][]; caption?: string }) {
  const [head, ...body] = rows;
  return (
    <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
      <table className="w-full text-left text-sm">
        {caption ? <caption className="sr-only">{caption}</caption> : null}
        <thead className="border-b border-slate-200 text-xs uppercase tracking-[0.08em] text-slate-500">
          <tr>
            {head.map((cell) => (
              <th key={cell} scope="col" className="px-4 py-3 font-medium">{cell}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 align-top">
          {body.map((row) => (
            <tr key={row.join("|")}>
              {row.map((cell, index) =>
                index === 0 ? (
                  <th key={cell} scope="row" className="px-4 py-3 font-medium text-slate-900">{cell}</th>
                ) : (
                  <td key={cell} className="px-4 py-3 leading-relaxed text-slate-600">{cell}</td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function FaqList({ faqs, heading = "Questions" }: { faqs: { question: string; answer: string }[]; heading?: string }) {
  if (faqs.length === 0) return null;
  return (
    <section className="mt-12">
      <h2 className="text-xl font-semibold tracking-tight">{heading}</h2>
      <dl className="mt-4 divide-y divide-slate-200 border-y border-slate-200">
        {faqs.map((faq) => (
          <div key={faq.question} className="py-4">
            <dt className="font-medium text-slate-900">{faq.question}</dt>
            <dd className="mt-1.5 leading-relaxed text-slate-600">{faq.answer}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function faqStructuredData(faqs: { question: string; answer: string }[]) {
  return {
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: { "@type": "Answer", text: faq.answer },
    })),
  };
}

export function EndCta() {
  return (
    <section className="mt-12 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="font-semibold">See pre-open leads in your territory</p>
        <p className="mt-0.5 text-sm text-slate-600">Pro is $50 a month for 30 ZIP codes, with a free first month.</p>
      </div>
      <div className="flex shrink-0 gap-2">
        <Link href="/pricing" className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800">
          See pricing
        </Link>
        <a href={CALENDLY_DEMO_URL} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50">
          Book a demo
        </a>
      </div>
    </section>
  );
}

export function RelatedLinks({ links }: { links: { href: string; label: string }[] }) {
  return (
    <nav aria-label="Related" className="mt-10">
      <p className="text-xs font-medium uppercase tracking-[0.08em] text-slate-500">Related</p>
      <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
        {links.map((link) => (
          <li key={link.href}>
            <Link href={link.href} className="text-slate-700 underline decoration-slate-300 underline-offset-4 hover:text-slate-900">
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

import Link from "next/link";
import { ArrowRight, CheckCircle2, ChevronDown } from "lucide-react";
import Footer from "@/components/landing/Footer";
import IndustryHeader from "./IndustryHeader";
import LeadCaptureForm from "./LeadCaptureForm";
import JsonLd from "./JsonLd";
import { CALENDLY_DEMO_URL } from "@/lib/demo-links";
import { industryPath, type Industry } from "@/lib/industries";
import { shouldShowProof, type PipelineProof } from "@/lib/pipeline-proof";
import { testimonialsFor } from "@/lib/testimonials";
import { absoluteUrl, SITE_NAME } from "@/lib/site-metadata";

const numberFormat = new Intl.NumberFormat("en-US");

const VALUE_POINTS = [
  {
    title: "High-LTV customers, found first",
    body: "New restaurants choose vendors once and keep them for years.",
  },
  {
    title: "Still deciding",
    body: "Each lead shows its stage, so you call while vendors are being chosen.",
  },
  {
    title: "Owner contact info",
    body: "Owner and operator names, with phone and email when public records list them.",
  },
];

function structuredData(industry: Industry) {
  const url = absoluteUrl(industryPath(industry.slug));
  return [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: absoluteUrl("/") },
        { "@type": "ListItem", position: 2, name: "Industries", item: absoluteUrl("/industry") },
        { "@type": "ListItem", position: 3, name: industry.label, item: url },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "Service",
      name: industry.h1,
      description: industry.lede,
      url,
      serviceType: "Sales lead generation",
      areaServed: { "@type": "Country", name: "United States" },
      audience: { "@type": "BusinessAudience", audienceType: industry.audience },
      provider: { "@type": "Organization", name: SITE_NAME, url: absoluteUrl("/") },
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: industry.faqs.map((faq) => ({
        "@type": "Question",
        name: faq.question,
        acceptedAnswer: { "@type": "Answer", text: faq.answer },
      })),
    },
  ];
}

function ExampleLead({ industry }: { industry: Industry }) {
  const rows: [string, string][] = [
    ["Concept", industry.example.concept],
    ["Stage", industry.example.stage],
    ["Opening", industry.example.opening],
    ["Owner", "M. Ortega, managing member"],
    ["Contact", "(415) •••-•••• · m•••@•••.com"],
  ];
  return (
    <figure className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <figcaption className="flex items-center justify-between border-b border-slate-100 pb-2.5">
        <span className="text-xs font-semibold text-slate-900">Example lead</span>
        <span className="text-[11px] text-slate-400">Illustrative</span>
      </figcaption>
      <dl className="divide-y divide-slate-100">
        {rows.map(([label, value]) => (
          <div key={label} className="grid grid-cols-[4.5rem_1fr] gap-3 py-2 text-sm">
            <dt className="text-xs leading-5 text-slate-500">{label}</dt>
            <dd className="text-slate-800">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs leading-relaxed text-emerald-900">
        <span className="font-semibold">Why now: </span>
        {industry.example.whyNow}
      </p>
    </figure>
  );
}

function Timeline({ industry }: { industry: Industry }) {
  const { timeline, engageAt } = industry;
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 md:col-span-2">
      <h2 className="mb-4 text-sm font-semibold text-slate-900">When to reach out</h2>
      <ol className="flex items-start">
        {timeline.map((step, index) => {
          const active = index === engageAt;
          return (
            <li key={step.stage} className="flex flex-1 flex-col items-center">
              <span
                className={`mb-2 text-center text-[10px] leading-tight sm:text-xs ${
                  active ? "font-semibold text-emerald-700" : "text-slate-600"
                }`}
              >
                {step.stage}
              </span>
              <div className="flex w-full items-center" aria-hidden>
                <div
                  className={`h-0.5 flex-1 ${
                    index === 0 ? "bg-transparent" : index <= engageAt ? "bg-emerald-400" : "bg-slate-200"
                  }`}
                />
                <div className="relative shrink-0">
                  {active && (
                    <div className="absolute inset-0 h-2.5 w-2.5 animate-ping rounded-full bg-emerald-500 opacity-75 motion-reduce:animate-none" />
                  )}
                  <div
                    className={`relative h-2.5 w-2.5 rounded-full ${
                      active ? "bg-emerald-500" : index < engageAt ? "bg-emerald-400" : "bg-slate-300"
                    }`}
                  />
                </div>
                <div
                  className={`h-0.5 flex-1 ${
                    index === timeline.length - 1
                      ? "bg-transparent"
                      : index < engageAt
                        ? "bg-emerald-400"
                        : "bg-slate-200"
                  }`}
                />
              </div>
              <span className="mt-1 text-center text-[10px] text-slate-400 sm:text-xs">{step.timing}</span>
            </li>
          );
        })}
      </ol>
      <p className="mt-3 text-right text-[10px] text-slate-400">Typical timing. It varies by city.</p>
    </div>
  );
}

export default function IndustryPage({
  industry,
  proof,
}: {
  industry: Industry;
  proof?: PipelineProof;
}) {
  const testimonial = testimonialsFor(industry.slug)[0];

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <JsonLd data={structuredData(industry)} />
      <IndustryHeader />

      <main className="flex-1 px-4 pb-10 pt-24 sm:px-6">
        <div className="mx-auto max-w-5xl space-y-4">
          {/* Hero */}
          <section className="grid items-center gap-8 pb-4 lg:grid-cols-5">
            <div className="lg:col-span-3">
              <nav aria-label="Breadcrumb" className="mb-3 text-xs text-slate-500">
                <ol className="flex items-center gap-1.5">
                  <li><Link href="/" className="hover:text-slate-900">Home</Link></li>
                  <li aria-hidden>/</li>
                  <li><Link href="/industry" className="hover:text-slate-900">Industries</Link></li>
                  <li aria-hidden>/</li>
                  <li aria-current="page" className="text-slate-700">{industry.label}</li>
                </ol>
              </nav>
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                  {industry.window.label}
                </span>
                <span className="text-xs text-slate-500">{industry.window.timing}</span>
              </div>
              <h1 className="text-2xl font-bold leading-snug text-slate-900 sm:text-3xl lg:text-4xl">
                {industry.h1}
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base">{industry.lede}</p>

              <ul className="mt-4 space-y-1.5">
                {VALUE_POINTS.map((point) => (
                  <li key={point.title} className="flex gap-2 text-sm">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" aria-hidden />
                    <span className="text-slate-600">
                      <span className="font-semibold text-slate-900">{point.title}.</span> {point.body}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="mt-5 max-w-xl">
                <LeadCaptureForm industry={industry.slug} placement="hero" />
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                <a
                  href={CALENDLY_DEMO_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-900"
                >
                  Or book a demo
                  <ArrowRight size={14} aria-hidden />
                </a>
                {shouldShowProof(proof) && (
                  <span className="text-xs text-slate-500">
                    {numberFormat.format(proof.reps)} reps · {numberFormat.format(proof.conversations)} restaurants
                    contacted · {numberFormat.format(proof.won)} deals won
                  </span>
                )}
              </div>
            </div>

            <div className="lg:col-span-2">
              <ExampleLead industry={industry} />
            </div>
          </section>

          {/* Timeline + why early wins */}
          <section className="grid gap-4 md:grid-cols-3">
            <Timeline industry={industry} />
            <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-5">
              <h2 className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-emerald-700">Why early wins</h2>
              <p className="text-sm leading-relaxed text-slate-700">{industry.insight}</p>
            </div>
          </section>

          {testimonial && (
            <figure className="rounded-xl border border-slate-200 p-5">
              <blockquote className="text-sm leading-relaxed text-slate-800">&ldquo;{testimonial.quote}&rdquo;</blockquote>
              <figcaption className="mt-2 text-xs text-slate-500">
                <span className="font-semibold text-slate-900">{testimonial.name}</span>, {testimonial.role},{" "}
                {testimonial.company}
              </figcaption>
            </figure>
          )}

          {/* FAQ */}
          <section className="rounded-xl border border-slate-200 p-5">
            <h2 className="mb-1 text-xs font-semibold text-slate-900">FAQ</h2>
            <div className="grid gap-x-8 md:grid-cols-2">
              {industry.faqs.map((faq) => (
                <details key={faq.question} className="group border-b border-slate-100 py-2.5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
                    <h3 className="text-sm font-medium text-slate-700">{faq.question}</h3>
                    <ChevronDown
                      size={14}
                      className="shrink-0 text-slate-400 transition-transform group-open:rotate-180"
                      aria-hidden
                    />
                  </summary>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{faq.answer}</p>
                </details>
              ))}
            </div>
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}

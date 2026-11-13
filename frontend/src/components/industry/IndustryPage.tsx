import Link from "next/link";
import { ArrowRight, CheckCircle2, ChevronDown, FileText, Mail, Phone, UserRound } from "lucide-react";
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

const VALUE_POINTS = ["High-LTV accounts", "Reached while deciding", "Owner contact info"];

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
  const lead = industry.example;
  const { signal } = lead;
  return (
    <figure className="flex h-full flex-col rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Example lead</p>
          <h2 className="mt-1 text-lg font-semibold text-slate-900">{lead.name}</h2>
          <p className="text-sm text-slate-500">{lead.address}</p>
        </div>
        <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
          {lead.opening}
        </span>
      </div>

      <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4">
        <div className="flex items-center justify-between gap-3 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
            <FileText size={13} aria-hidden />
            {signal.kind}
            <span className="font-normal text-slate-400">· {signal.source}</span>
          </span>
          <span className="shrink-0">{signal.date}</span>
        </div>
        <p className="mt-2 text-sm font-medium text-slate-900">{signal.title}</p>
        <dl className="mt-2 space-y-1">
          {signal.lines.map(([label, value]) => (
            <div key={label} className="grid grid-cols-[5.5rem_1fr] gap-3 text-xs">
              <dt className="text-slate-400">{label}</dt>
              <dd className="text-slate-700">{value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-3">
        {lead.fields.map(([label, value]) => (
          <div key={label}>
            <dt className="text-[11px] text-slate-400">{label}</dt>
            <dd className="text-sm text-slate-800">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-auto pt-5">
        <div className="space-y-1.5 border-t border-slate-100 pt-4 text-sm text-slate-700">
          <p className="flex items-center gap-2">
            <UserRound size={14} className="shrink-0 text-slate-400" aria-hidden />
            <span className="font-medium text-slate-900">{lead.owner.name}</span>
            <span className="text-slate-500">· {lead.owner.role}</span>
          </p>
          <p className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
            <span className="inline-flex items-center gap-2">
              <Phone size={14} className="shrink-0 text-slate-400" aria-hidden />
              {lead.phone}
            </span>
            <span className="inline-flex items-center gap-2">
              <Mail size={14} className="shrink-0 text-slate-400" aria-hidden />
              {lead.email}
            </span>
          </p>
        </div>
      </div>
    </figure>
  );
}

function Timeline({ industry }: { industry: Industry }) {
  const { timeline, engageAt } = industry;
  return (
    <div className="flex h-full flex-col rounded-xl border border-slate-200 bg-white p-6">
      <h2 className="text-sm font-semibold text-slate-900">When to reach out</h2>
      <ol className="relative mt-4 flex flex-1 flex-col justify-between before:absolute before:bottom-5 before:left-[17px] before:top-5 before:w-px before:bg-slate-200">
        {timeline.map((step, index) => {
          const active = index === engageAt;
          return (
            <li
              key={step.stage}
              className={`relative flex items-center gap-3 rounded-lg px-3 py-2.5 ${active ? "bg-emerald-50" : ""}`}
            >
              <span className="relative flex h-2.5 w-2.5 shrink-0">
                {active && (
                  <span className="absolute inset-0 animate-ping rounded-full bg-emerald-500 opacity-75 motion-reduce:animate-none" />
                )}
                <span
                  className={`relative h-2.5 w-2.5 rounded-full ${
                    active ? "bg-emerald-500" : index < engageAt ? "bg-emerald-300" : "bg-slate-300"
                  }`}
                />
              </span>
              <span className={`flex-1 text-sm ${active ? "font-semibold text-emerald-800" : "text-slate-700"}`}>
                {step.stage}
              </span>
              <span className={`text-xs ${active ? "text-emerald-700" : "text-slate-400"}`}>{step.timing}</span>
            </li>
          );
        })}
      </ol>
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

      <main className="flex-1 px-4 pb-16 pt-28 sm:px-6">
        {/* Hero */}
        <section className="mx-auto max-w-3xl text-center">
          <nav aria-label="Breadcrumb" className="text-xs text-slate-500">
            <ol className="flex items-center justify-center gap-1.5">
              <li><Link href="/" className="hover:text-slate-900">Home</Link></li>
              <li aria-hidden>/</li>
              <li><Link href="/industry" className="hover:text-slate-900">Industries</Link></li>
              <li aria-hidden>/</li>
              <li aria-current="page" className="text-slate-700">{industry.label}</li>
            </ol>
          </nav>
          <p className="mt-5 inline-flex items-center gap-2 text-xs">
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-medium text-emerald-700">
              {industry.window.label}
            </span>
            <span className="text-slate-500">{industry.window.timing}</span>
          </p>
          <h1 className="mt-4 text-3xl font-bold leading-tight tracking-tight [text-wrap:balance] text-slate-900 sm:text-4xl lg:text-[2.75rem]">
            {industry.h1}
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-slate-600">{industry.lede}</p>

          <ul className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
            {VALUE_POINTS.map((point) => (
              <li key={point} className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" aria-hidden />
                {point}
              </li>
            ))}
          </ul>

          <div className="mx-auto mt-8 max-w-xl text-left">
            <LeadCaptureForm industry={industry.slug} placement="hero" />
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm">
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
        </section>

        <div className="mx-auto mt-14 max-w-5xl space-y-6">
          {/* Example lead + timing */}
          <section className="grid gap-6 lg:grid-cols-5">
            <div className="lg:col-span-3">
              <ExampleLead industry={industry} />
            </div>
            <div className="lg:col-span-2">
              <Timeline industry={industry} />
            </div>
          </section>

          {testimonial && (
            <figure className="rounded-xl border border-slate-200 p-6 text-center">
              <blockquote className="text-base leading-relaxed text-slate-800">&ldquo;{testimonial.quote}&rdquo;</blockquote>
              <figcaption className="mt-3 text-sm text-slate-500">
                <span className="font-semibold text-slate-900">{testimonial.name}</span>, {testimonial.role},{" "}
                {testimonial.company}
              </figcaption>
            </figure>
          )}

          {/* FAQ */}
          <section className="rounded-xl border border-slate-200 p-6">
            <h2 className="text-sm font-semibold text-slate-900">FAQ</h2>
            <div className="mt-2 grid gap-x-10 md:grid-cols-2">
              {industry.faqs.map((faq) => (
                <details
                  key={faq.question}
                  className="group border-t border-slate-100 py-3 first:border-t-0 md:[&:nth-child(2)]:border-t-0"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
                    <h3 className="text-sm font-medium text-slate-700">{faq.question}</h3>
                    <ChevronDown
                      size={14}
                      className="shrink-0 text-slate-400 transition-transform group-open:rotate-180"
                      aria-hidden
                    />
                  </summary>
                  <p className="mt-2 text-sm leading-relaxed text-slate-500">{faq.answer}</p>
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

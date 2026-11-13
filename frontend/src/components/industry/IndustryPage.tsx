import Image from "next/image";
import { ArrowRight, CheckCircle2, ChevronDown } from "lucide-react";
import Footer from "@/components/landing/Footer";
import IndustryHeader from "./IndustryHeader";
import LeadCaptureForm from "./LeadCaptureForm";
import ExampleLeadCard from "./ExampleLeadCard";
import JsonLd from "./JsonLd";
import { CALENDLY_DEMO_URL } from "@/lib/demo-links";
import { industryPath, type Industry } from "@/lib/industries";
import { shouldShowProof, type PipelineProof } from "@/lib/pipeline-proof";
import { testimonialsFor } from "@/lib/testimonials";
import { absoluteUrl, SITE_NAME } from "@/lib/site-metadata";

const numberFormat = new Intl.NumberFormat("en-US");

const VALUE_POINTS = ["High-LTV accounts", "Reached while deciding", "Owner contact info"];

/** The original industry photos, shown whole. Sizes are the files' real pixels. */
const PHOTOS: Record<string, { alt: string; width: number; height: number }> = {
  "point-of-sale": { alt: "Countertop POS terminal taking a tap payment", width: 1200, height: 655 },
  "food-distributors": { alt: "Chefs prepping fresh produce in a restaurant kitchen", width: 612, height: 408 },
  equipment: { alt: "Technician installing stainless kitchen equipment", width: 1200, height: 900 },
  "online-ordering": { alt: "Phones showing restaurant ordering apps", width: 740, height: 493 },
  "alcohol-distribution": { alt: "Sommelier choosing a bottle from a wine wall", width: 770, height: 433 },
  payroll: { alt: "Restaurant owners reviewing paperwork at the counter", width: 1000, height: 664 },
  loyalty: { alt: "Customer paying by phone at a restaurant counter", width: 900, height: 450 },
};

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

function Timeline({ industry }: { industry: Industry }) {
  const { timeline, engageAt } = industry;
  return (
    <div>
      <h2 className="text-xs font-semibold text-slate-900">When to reach out</h2>
      <ol className="mt-4 flex items-start">
        {timeline.map((step, index) => {
          const active = index === engageAt;
          return (
            <li key={step.stage} className="flex flex-1 flex-col items-center">
              <div className="flex w-full items-center" aria-hidden>
                <div
                  className={`h-0.5 flex-1 ${
                    index === 0 ? "bg-transparent" : index <= engageAt ? "bg-emerald-400" : "bg-slate-200"
                  }`}
                />
                <span className="relative flex h-2.5 w-2.5 shrink-0">
                  {active && (
                    <span className="absolute inset-0 animate-ping rounded-full bg-emerald-500 opacity-75 motion-reduce:animate-none" />
                  )}
                  <span
                    className={`relative h-2.5 w-2.5 rounded-full ${
                      active ? "bg-emerald-500" : index < engageAt ? "bg-emerald-400" : "bg-slate-300"
                    }`}
                  />
                </span>
                <div
                  className={`h-0.5 flex-1 ${
                    index === timeline.length - 1 ? "bg-transparent" : index < engageAt ? "bg-emerald-400" : "bg-slate-200"
                  }`}
                />
              </div>
              <span
                className={`mt-2 text-center text-[11px] leading-tight ${
                  active ? "font-semibold text-emerald-700" : "text-slate-600"
                }`}
              >
                {step.stage}
              </span>
              <span className={`mt-0.5 text-center text-[10px] ${active ? "text-emerald-600" : "text-slate-400"}`}>
                {step.timing}
              </span>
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

      <main className="flex-1 px-4 pb-16 pt-24 sm:px-6 lg:px-8">
        {/* Core: one container, text left, lead right, fits one viewport on desktop */}
        <section className="mx-auto grid max-w-7xl items-center gap-10 rounded-3xl border border-slate-200 bg-slate-50/70 p-6 sm:p-10 lg:min-h-[calc(100svh-8rem)] lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-14 lg:px-12 lg:py-10">
          <div>
            <div>
              {PHOTOS[industry.slug] && (
                <Image
                  src={`/images/industry/${industry.slug}.webp`}
                  alt={PHOTOS[industry.slug].alt}
                  width={PHOTOS[industry.slug].width}
                  height={PHOTOS[industry.slug].height}
                  priority
                  sizes="320px"
                  className="mb-7 h-36 w-auto rounded-2xl sm:h-40"
                />
              )}
              <h1 className="text-3xl font-bold leading-tight tracking-tight text-slate-900 [text-wrap:balance] sm:text-4xl lg:text-[2.6rem]">
                {industry.h1}
              </h1>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600">{industry.lede}</p>

              <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2">
                {VALUE_POINTS.map((point) => (
                  <li key={point} className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" aria-hidden />
                    {point}
                  </li>
                ))}
              </ul>

              <div className="mt-7 max-w-xl">
                <LeadCaptureForm industry={industry.slug} placement="hero" />
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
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

          </div>

          <div className="flex flex-col gap-5 lg:w-full lg:max-w-[30rem] lg:justify-self-end">
            <ExampleLeadCard industry={industry} />
            <div className="rounded-2xl border border-slate-200 bg-white px-4 py-4">
              <Timeline industry={industry} />
            </div>
          </div>
        </section>

        <div className="mx-auto mt-6 max-w-7xl space-y-6">
          {testimonial && (
            <figure className="rounded-3xl border border-slate-200 p-8">
              <blockquote className="text-base leading-relaxed text-slate-800">&ldquo;{testimonial.quote}&rdquo;</blockquote>
              <figcaption className="mt-3 text-sm text-slate-500">
                <span className="font-semibold text-slate-900">{testimonial.name}</span>, {testimonial.role},{" "}
                {testimonial.company}
              </figcaption>
            </figure>
          )}

          {/* FAQ */}
          <section className="rounded-3xl border border-slate-200 p-6 sm:p-10 lg:px-12">
            <h2 className="text-sm font-semibold text-slate-900">FAQ</h2>
            <div className="mt-3 grid gap-x-14 md:grid-cols-2">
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

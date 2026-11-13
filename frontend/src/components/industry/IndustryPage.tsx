import Link from "next/link";
import { ArrowRight } from "lucide-react";
import Footer from "@/components/landing/Footer";
import IndustryHeader from "./IndustryHeader";
import LeadCaptureForm from "./LeadCaptureForm";
import JsonLd from "./JsonLd";
import { CALENDLY_DEMO_URL } from "@/lib/demo-links";
import { INDUSTRIES, industryPath, type Industry } from "@/lib/industries";
import { shouldShowProof, type PipelineProof } from "@/lib/pipeline-proof";
import { testimonialsFor } from "@/lib/testimonials";
import { absoluteUrl, SITE_NAME } from "@/lib/site-metadata";

const numberFormat = new Intl.NumberFormat("en-US");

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

function SectionHeading({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div className="mb-6">
      <p className="text-xs font-medium uppercase tracking-[0.08em] text-[#756f63]">{eyebrow}</p>
      <h2 className="mt-1.5 text-xl font-semibold tracking-tight text-[#17211c] sm:text-2xl">{title}</h2>
    </div>
  );
}

function ExampleRecord({ industry }: { industry: Industry }) {
  const rows: [string, string][] = [
    ["Concept", industry.example.concept],
    ["Stage", industry.example.stage],
    ["Opening", industry.example.opening],
  ];
  return (
    <figure className="rounded-2xl border border-[#e2d8ca] bg-[#fffdf8] p-5 shadow-[0_18px_46px_rgba(36,42,38,0.08)]">
      <figcaption className="flex items-center justify-between border-b border-[#ece4d7] pb-3">
        <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#756f63]">Lead record</span>
        <span className="font-mono text-[11px] text-[#9a9283]">illustrative</span>
      </figcaption>
      <dl className="divide-y divide-[#f0e9de]">
        {rows.map(([label, value]) => (
          <div key={label} className="grid grid-cols-[5.5rem_1fr] gap-3 py-2.5 text-sm">
            <dt className="font-mono text-xs leading-5 text-[#8a8478]">{label}</dt>
            <dd className="text-[#17211c]">{value}</dd>
          </div>
        ))}
        <div className="grid grid-cols-[5.5rem_1fr] gap-3 py-2.5 text-sm">
          <dt className="font-mono text-xs leading-5 text-[#8a8478]">Evidence</dt>
          <dd className="flex flex-wrap gap-1.5">
            {industry.signals.slice(0, 3).map((signal) => (
              <span key={signal.name} className="rounded-md border border-[#e6ded1] px-2 py-0.5 text-xs text-[#3f4841]">
                {signal.name}
              </span>
            ))}
          </dd>
        </div>
      </dl>
      <div className="mt-3 rounded-lg bg-[#f6f1e9] p-3">
        <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#756f63]">Why now</p>
        <p className="mt-1 text-sm leading-relaxed text-[#2c3a31]">{industry.example.whyNow}</p>
      </div>
    </figure>
  );
}

function ProofStrip({ proof }: { proof: PipelineProof }) {
  const stats: [string, number][] = [
    ["sales reps working leads", proof.reps],
    ["restaurants contacted", proof.conversations],
    ["meetings set", proof.meetings],
    ["deals won", proof.won],
  ];
  return (
    <section aria-label="Customer results" className="border-y border-[#e6ded1] bg-[#fbf8f2] px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-5xl">
        <dl className="grid grid-cols-2 gap-6 sm:grid-cols-4">
          {stats.map(([label, value]) => (
            <div key={label}>
              <dd className="text-3xl font-semibold tabular-nums tracking-tight text-[#17211c]">
                {numberFormat.format(value)}
              </dd>
              <dt className="mt-1 text-sm text-[#4e584f]">{label}</dt>
            </div>
          ))}
        </dl>
        <p className="mt-5 text-xs text-[#8a8478]">
          Leads customers tracked in OpeningSignal&rsquo;s pipeline, self-reported. Updated hourly, as of {proof.asOf}.
        </p>
      </div>
    </section>
  );
}

export default function IndustryPage({
  industry,
  proof,
}: {
  industry: Industry;
  proof?: PipelineProof;
}) {
  const related = INDUSTRIES.filter((item) => item.slug !== industry.slug);
  const testimonials = testimonialsFor(industry.slug);

  return (
    <div className="flex min-h-screen flex-col bg-[#f6f1e9] text-[#17211c]">
      <JsonLd data={structuredData(industry)} />
      <IndustryHeader />

      <main className="flex-1 pt-24 sm:pt-28">
        {/* Hero */}
        <section className="px-4 pb-14 sm:px-6">
          <div className="mx-auto max-w-5xl">
            <nav aria-label="Breadcrumb" className="mb-6 text-xs text-[#756f63]">
              <ol className="flex items-center gap-1.5">
                <li><Link href="/" className="hover:text-[#17211c]">Home</Link></li>
                <li aria-hidden>/</li>
                <li><Link href="/industry" className="hover:text-[#17211c]">Industries</Link></li>
                <li aria-hidden>/</li>
                <li aria-current="page" className="text-[#3f4841]">{industry.label}</li>
              </ol>
            </nav>

            <div className="grid items-start gap-10 lg:grid-cols-[1.35fr_1fr]">
              <div>
                <p className="text-sm font-medium text-emerald-800">
                  {industry.window.label}: {industry.window.timing}
                </p>
                <h1 className="mt-3 text-[2rem] font-semibold leading-[1.08] tracking-tight sm:text-[2.6rem]">
                  {industry.h1}
                </h1>
                <p className="mt-5 max-w-xl text-base leading-relaxed text-[#4e584f]">{industry.lede}</p>
                <div className="mt-7 max-w-xl">
                  <LeadCaptureForm industry={industry.slug} placement="hero" />
                </div>
                <a
                  href={CALENDLY_DEMO_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-[#3f4841] hover:text-[#17211c]"
                >
                  Or book a demo
                  <ArrowRight size={14} aria-hidden />
                </a>
              </div>
              <ExampleRecord industry={industry} />
            </div>
          </div>
        </section>

        {shouldShowProof(proof) && <ProofStrip proof={proof} />}

        {/* Timeline */}
        <section className="px-4 py-14 sm:px-6">
          <div className="mx-auto max-w-5xl">
            <SectionHeading eyebrow="Timing" title={`When ${industry.audience} should reach out`} />
            <ol className="grid gap-px overflow-hidden rounded-2xl border border-[#e2d8ca] bg-[#e2d8ca] sm:grid-cols-2 lg:grid-cols-3">
              {industry.timeline.map((step, index) => {
                const active = index === industry.engageAt;
                return (
                  <li key={step.stage} className={`p-5 ${active ? "bg-[#17211c] text-white" : "bg-[#fffdf8]"}`}>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className={`font-mono text-xs ${active ? "text-emerald-300" : "text-[#8a8478]"}`}>
                        {String(index + 1).padStart(2, "0")} · {step.timing}
                      </span>
                      {active && <span className="text-xs font-medium text-emerald-300">Reach out here</span>}
                    </div>
                    <p className="mt-2 font-semibold">{step.stage}</p>
                    <p className={`mt-1 text-sm leading-relaxed ${active ? "text-white/75" : "text-[#4e584f]"}`}>{step.note}</p>
                  </li>
                );
              })}
            </ol>
            <p className="mt-3 text-xs text-[#8a8478]">Typical timing. It varies by city and by how much construction a space needs.</p>
          </div>
        </section>

        {/* Signals */}
        <section className="px-4 pb-14 sm:px-6">
          <div className="mx-auto max-w-5xl">
            <SectionHeading eyebrow="Data" title={`Signals we track for ${industry.label.toLowerCase()}`} />
            <dl className="grid gap-x-10 gap-y-5 sm:grid-cols-2">
              {industry.signals.map((signal) => (
                <div key={signal.name} className="border-t border-[#e2d8ca] pt-4">
                  <dt className="font-semibold">{signal.name}</dt>
                  <dd className="mt-1 text-sm leading-relaxed text-[#4e584f]">{signal.detail}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-6 text-sm text-[#4e584f]">
              Each record is matched across sources and checked daily. See{" "}
              <Link href="/coverage" className="font-medium text-[#17211c] underline underline-offset-4">coverage by market</Link>.
            </p>
          </div>
        </section>

        {/* Workflows + economics */}
        <section className="px-4 pb-14 sm:px-6">
          <div className="mx-auto grid max-w-5xl gap-10 lg:grid-cols-[1.35fr_1fr]">
            <div>
              <SectionHeading eyebrow="Workflow" title="How sales teams use it" />
              <ol className="space-y-5">
                {industry.workflows.map((item, index) => (
                  <li key={item.title} className="grid grid-cols-[2rem_1fr] gap-2">
                    <span className="font-mono text-sm text-[#8a8478]">{String(index + 1).padStart(2, "0")}</span>
                    <div>
                      <p className="font-semibold">{item.title}</p>
                      <p className="mt-1 text-sm leading-relaxed text-[#4e584f]">{item.body}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
            <div>
              <SectionHeading eyebrow="Economics" title="The math" />
              <dl className="rounded-2xl border border-[#e2d8ca] bg-[#fffdf8]">
                {industry.economics.map((item) => (
                  <div key={item.label} className="flex items-baseline justify-between gap-4 border-b border-[#f0e9de] px-5 py-4 last:border-b-0">
                    <dt className="text-sm text-[#4e584f]">{item.label}</dt>
                    <dd className="text-right font-semibold tabular-nums">{item.value}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-2 text-xs text-[#8a8478]">Industry ranges, not guarantees.</p>
            </div>
          </div>
        </section>

        {testimonials.length > 0 && (
          <section className="px-4 pb-14 sm:px-6">
            <div className="mx-auto max-w-5xl">
              <SectionHeading eyebrow="Customers" title="What reps say" />
              <div className="grid gap-4 md:grid-cols-2">
                {testimonials.map((item) => (
                  <figure key={`${item.name}-${item.company}`} className="rounded-2xl border border-[#e2d8ca] bg-[#fffdf8] p-6">
                    {item.result && <p className="text-sm font-semibold text-emerald-800">{item.result}</p>}
                    <blockquote className="mt-2 text-base leading-relaxed text-[#17211c]">&ldquo;{item.quote}&rdquo;</blockquote>
                    <figcaption className="mt-4 text-sm text-[#4e584f]">
                      <span className="font-semibold text-[#17211c]">{item.name}</span>, {item.role}, {item.company}
                    </figcaption>
                  </figure>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* FAQ */}
        <section className="px-4 pb-14 sm:px-6">
          <div className="mx-auto max-w-5xl">
            <SectionHeading eyebrow="FAQ" title="Questions from sales teams" />
            <div className="divide-y divide-[#e2d8ca] border-y border-[#e2d8ca]">
              {industry.faqs.map((faq, index) => (
                <details key={faq.question} open={index === 0} className="group py-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold [&::-webkit-details-marker]:hidden">
                    <h3 className="text-base">{faq.question}</h3>
                    <span aria-hidden className="text-[#8a8478] transition-transform group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#4e584f]">{faq.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="px-4 pb-14 sm:px-6">
          <div className="mx-auto max-w-5xl rounded-2xl bg-[#17211c] p-6 text-white sm:p-10">
            <div className="grid items-center gap-8 lg:grid-cols-[1fr_1.1fr]">
              <div>
                <h2 className="text-2xl font-semibold tracking-tight">See who is opening in your territory</h2>
                <p className="mt-2 text-sm leading-relaxed text-white/70">
                  Send your work email and a ZIP code. We reply with recent pre-opening leads near it.
                </p>
              </div>
              <div className="rounded-xl bg-[#fffdf8] p-4">
                <LeadCaptureForm industry={industry.slug} placement="footer" />
              </div>
            </div>
          </div>
        </section>

        {/* Related */}
        <section className="px-4 pb-16 sm:px-6">
          <div className="mx-auto max-w-5xl">
            <h2 className="text-sm font-semibold text-[#17211c]">Other industries</h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {related.map((item) => (
                <li key={item.slug}>
                  <Link
                    href={industryPath(item.slug)}
                    className="inline-block rounded-full border border-[#d8cfbf] px-3 py-1.5 text-sm text-[#3f4841] transition-colors hover:border-[#17211c] hover:text-[#17211c]"
                  >
                    Leads for {item.label.toLowerCase()}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}

import Image from "next/image";
import ExampleLeadCard from "@/components/industry/ExampleLeadCard";
import { GUIDE_PHOTOS, licenseUrl, type GuidePhoto, type GuidePhotoId } from "@/lib/guide-photos";
import { getIndustry } from "@/lib/industries";

/** A real street photo, wider than the text column, with credit under it. */
export function FieldPhoto({ id, caption, priority = false }: { id: GuidePhotoId; caption: string; priority?: boolean }) {
  const photo: GuidePhoto = GUIDE_PHOTOS[id];
  const portrait = photo.height > photo.width;
  return (
    <figure className={portrait ? "mt-6 w-[15rem] max-w-full sm:float-right sm:mb-4 sm:ml-8 sm:mt-1 sm:w-[17rem]" : "mt-6 lg:-mx-12"}>
      <Image
        src={photo.src}
        width={photo.width}
        height={photo.height}
        alt={photo.alt}
        priority={priority}
        sizes={portrait ? "272px" : "(min-width: 1024px) 864px, 100vw"}
        style={portrait ? undefined : { objectPosition: photo.focus ?? "50% 50%" }}
        className={`w-full rounded-xl bg-[#e9e2d6] ${portrait ? "" : "aspect-[16/10] object-cover"}`}
      />
      <figcaption className="mt-2.5 text-sm leading-relaxed text-slate-700">
        {caption}
        <span className="mt-1 block text-xs text-slate-500">
          Photo:{" "}
          <a href={photo.source} className="underline decoration-slate-300 underline-offset-2 hover:text-slate-700" rel="noopener">
            {photo.author}
          </a>
          ,{" "}
          <a href={licenseUrl(photo)} className="underline decoration-slate-300 underline-offset-2 hover:text-slate-700" rel="noopener license">
            {photo.license}
          </a>
          , resized.
        </span>
      </figcaption>
    </figure>
  );
}

/** Months relative to opening day. Negative is before opening. */
type Span = { label: string; from: number; to: number };

const AXIS_FROM = -12;
const AXIS_TO = 6;
const AXIS_SPAN = AXIS_TO - AXIS_FROM;
const TICKS = [-12, -9, -6, -3, 0, 3, 6];

const RECORDS: Span[] = [
  { label: "Business name filed", from: -12, to: -5 },
  { label: "Building permit", from: -9, to: -3 },
  { label: "Health plan check", from: -6, to: -2 },
  { label: "Liquor license posted", from: -4, to: -2 },
  { label: "Hiring posts, signage", from: -2, to: 0 },
];

const DECISIONS: Span[] = [
  { label: "Kitchen equipment", from: -5, to: -3 },
  { label: "Alcohol", from: -5, to: -2 },
  { label: "Food distribution", from: -4, to: -2 },
  { label: "POS and payments", from: -2.5, to: -1.5 },
  { label: "Payroll and HR", from: -2, to: -1 },
  { label: "Online ordering", from: -0.5, to: 3 },
  { label: "Loyalty, marketing", from: 2, to: 6 },
];

const pct = (month: number) => ((month - AXIS_FROM) / AXIS_SPAN) * 100;
const tickLabel = (month: number) => (month === 0 ? "Opening" : month < 0 ? `${-month} mo` : `+${month} mo`);

function Track({ span, barClass }: { span: Span; barClass: string }) {
  return (
    <div className="grid grid-cols-1 gap-1 py-1 sm:grid-cols-[10.5rem_1fr] sm:items-center sm:gap-3">
      <span className="text-[13px] text-slate-700">{span.label}</span>
      <div className="relative h-2.5">
        <span aria-hidden className="absolute inset-y-[-6px] w-px bg-slate-400/60" style={{ left: `${pct(0)}%` }} />
        <span
          className={`absolute inset-y-0 rounded-full ${barClass}`}
          style={{ left: `${pct(span.from)}%`, width: `${pct(span.to) - pct(span.from)}%` }}
        />
      </div>
    </div>
  );
}

/**
 * The guides' one chart: when public records appear vs when vendors get
 * picked. The overlap is the reason pre-opening leads exist.
 */
export function BuyingWindow({ highlight = [] }: { highlight?: string[] }) {
  const describe = (spans: Span[]) =>
    spans.map((span) => `${span.label}: ${tickLabel(span.from)} to ${tickLabel(span.to)}`).join("; ");
  return (
    <figure className="mt-6 rounded-xl border border-[#e2d9ca] bg-[#fffdf8] px-4 py-5 sm:px-6 lg:-mx-12">
      <div role="img" aria-label={`Public records: ${describe(RECORDS)}. Vendor decisions: ${describe(DECISIONS)}.`}>
        <p className="text-sm font-semibold text-slate-900">Records show up while the decisions are still open</p>
        <div aria-hidden>
          <p className="mt-4 text-xs font-medium text-emerald-700">Public records appear</p>
          {RECORDS.map((span) => (
            <Track key={span.label} span={span} barClass="bg-emerald-500" />
          ))}
          <p className="mt-4 text-xs font-medium text-slate-900">Vendors get picked</p>
          {DECISIONS.map((span) => (
            <Track
              key={span.label}
              span={span}
              barClass={highlight.length === 0 || highlight.includes(span.label) ? "bg-[#17211c]" : "bg-slate-300"}
            />
          ))}
          <div className="grid grid-cols-1 sm:grid-cols-[10.5rem_1fr] sm:gap-3">
            <span className="hidden sm:block" />
            <div className="relative mt-2 h-4 text-[11px] text-slate-500">
              {TICKS.map((month) => (
                <span
                  key={month}
                  className={`absolute top-0 -translate-x-1/2 whitespace-nowrap ${month === 0 ? "font-medium text-slate-800" : ""} ${
                    month === AXIS_FROM ? "translate-x-0" : month === AXIS_TO ? "-translate-x-full" : ""
                  } ${Math.abs(month) === 9 || Math.abs(month) === 3 ? "hidden sm:inline" : ""}`}
                  style={{ left: `${pct(month)}%` }}
                >
                  {tickLabel(month)}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
      <figcaption className="mt-4 border-t border-[#e2d9ca] pt-3 text-sm leading-relaxed text-slate-600">
        Typical ranges for independent restaurants. Chains and fast builds compress them. OpeningSignal reads these records
        every day and adds each one to the lead when it lands, so you see the project while your decision is still open.
      </figcaption>
    </figure>
  );
}

const ANATOMY: { title: string; body: string }[] = [
  {
    title: "Opening stage and window",
    body: "Pre-open with an estimated month. It tells you whether this is a call this week or a reminder for next quarter.",
  },
  {
    title: "The owner by name",
    body: "Filings name the owner. Enrichment adds a direct phone and email when one is public, so you skip the info@ inbox.",
  },
  {
    title: "The record behind it",
    body: "Each permit, plan check or license links to the source. That record is your first line: you open with a fact, not a pitch.",
  },
  {
    title: "AI brief, in the app",
    body: "A short read on the concept, the operator's other locations and why the opening estimate is what it is.",
  },
];

/** A sample lead with notes on what each part does for a rep. */
export function LeadAnatomy({ industrySlug }: { industrySlug: string }) {
  const industry = getIndustry(industrySlug);
  if (!industry) return null;
  return (
    <figure className="mt-6 grid gap-6 lg:-mx-12 lg:grid-cols-[minmax(0,23rem)_1fr] lg:items-start">
      <ExampleLeadCard industry={industry} />
      <figcaption>
        <p className="text-sm text-slate-500">A sample lead. The business and owner are made up, and contact details are masked here.</p>
        <dl className="mt-3 space-y-4">
          {ANATOMY.map((item) => (
            <div key={item.title} className="border-l-2 border-emerald-500 pl-3">
              <dt className="text-sm font-semibold text-slate-900">{item.title}</dt>
              <dd className="mt-0.5 text-sm leading-relaxed text-slate-600">{item.body}</dd>
            </div>
          ))}
        </dl>
      </figcaption>
    </figure>
  );
}

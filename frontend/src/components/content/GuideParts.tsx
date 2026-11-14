import { daysBetween, eventDate, getDeal, medianDaysLeadToWon, WON_DEALS, type DealEventKind, type WonDeal } from "@/lib/won-deals";

const fullDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const monthOnly = new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric", timeZone: "UTC" });

function formatDate(value: string): string {
  return value.length === 7 ? monthOnly.format(new Date(`${value}-15`)) : fullDate.format(new Date(value));
}

/** A dark bar where the restaurant name would be. */
function Redacted({ width = "w-24" }: { width?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 align-middle">
      <span aria-hidden className={`inline-block h-[0.95em] ${width} rounded-[3px] bg-[#17211c]`} />
      <span className="sr-only">Restaurant name hidden</span>
    </span>
  );
}

const DOT: Record<DealEventKind, string> = {
  record: "border-slate-400 bg-[#fffdf8]",
  lead: "border-emerald-600 bg-emerald-500",
  won: "border-[#17211c] bg-[#17211c]",
  open: "border-slate-500 bg-slate-200",
};

/** One real won deal, told as dated events. */
export function DealCaseFile({ id }: { id: string }) {
  const deal = getDeal(id);
  if (!deal) return null;
  return (
    <figure className="mt-6 rounded-xl border border-[#e2d9ca] bg-[#fffdf8] px-4 py-4 sm:px-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="text-sm font-semibold text-slate-900">Won by {deal.vendor}</p>
        <p className="text-xs text-slate-500">First record: {deal.firstSignal}</p>
      </div>
      <p className="mt-1.5 text-[15px] text-slate-800">
        <Redacted /> <span className="ml-1">{deal.concept}, {deal.place}</span>
      </p>
      <ol className="mt-4 space-y-2.5 border-l border-[#e2d9ca] pl-4">
        {deal.events.map((event) => (
          <li key={`${event.date}-${event.text}`} className="relative grid gap-0.5 sm:grid-cols-[6.5rem_1fr] sm:gap-3">
            <span aria-hidden className={`absolute -left-[21.5px] top-[5px] h-2.5 w-2.5 rounded-full border-2 ${DOT[event.kind]}`} />
            <span className="text-xs tabular-nums text-slate-500 sm:pt-px">{formatDate(event.date)}</span>
            <span className={`text-sm leading-snug ${event.kind === "won" ? "font-semibold text-slate-900" : "text-slate-700"}`}>
              {event.text}
            </span>
          </li>
        ))}
      </ol>
      <figcaption className="mt-4 border-t border-[#e2d9ca] pt-3 text-sm font-medium leading-relaxed text-slate-900">
        {deal.takeaway}
      </figcaption>
    </figure>
  );
}

function openedLabel(deal: WonDeal): string {
  const opened = eventDate(deal, "open");
  return opened ? formatDate(opened) : "Not yet";
}

/** Every won deal in one table, with the numbers that matter to a rep. */
export function DealLedger() {
  const fromPlanReview = WON_DEALS.filter((deal) => /plan (review|check)/i.test(deal.firstSignal)).length;
  return (
    <figure className="mt-6 lg:-mx-12">
      <p className="text-[15px] leading-relaxed text-slate-800">
        Median <strong className="font-semibold">{medianDaysLeadToWon()} days</strong> from lead to won.{" "}
        {fromPlanReview} of {WON_DEALS.length} started from a health plan review or plan check. None started from a liquor license.
      </p>
      <div className="mt-3 overflow-x-auto rounded-xl border border-[#e2d9ca] bg-[#fffdf8]">
        <table className="w-full min-w-[44rem] text-left text-sm">
          <caption className="sr-only">Deals customers marked won from OpeningSignal leads</caption>
          <thead className="border-b border-[#e2d9ca] text-[13px] text-slate-500">
            <tr>
              <th scope="col" className="px-4 py-2.5 font-medium">Won by</th>
              <th scope="col" className="px-4 py-2.5 font-medium">Restaurant</th>
              <th scope="col" className="px-4 py-2.5 font-medium">First record</th>
              <th scope="col" className="px-4 py-2.5 font-medium">Lead added</th>
              <th scope="col" className="px-4 py-2.5 font-medium">Marked won</th>
              <th scope="col" className="px-4 py-2.5 font-medium">Opened</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#ece5d8] align-top">
            {WON_DEALS.map((deal) => {
              const lead = eventDate(deal, "lead")!;
              const won = eventDate(deal, "won")!;
              return (
                <tr key={deal.id}>
                  <td className="px-4 py-3 font-semibold text-slate-900">{deal.vendor}</td>
                  <td className="px-4 py-3 text-slate-700">
                    <Redacted width="w-16" />
                    <span className="mt-1 block leading-snug">{deal.concept}</span>
                    <span className="block text-xs text-slate-500">{deal.place}</span>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{deal.firstSignal}</td>
                  <td className="whitespace-nowrap px-4 py-3 tabular-nums text-slate-700">{formatDate(lead)}</td>
                  <td className="whitespace-nowrap px-4 py-3 tabular-nums text-slate-900">
                    {formatDate(won)}
                    <span className="block text-xs text-slate-500">{daysBetween(lead, won)} days later</span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 tabular-nums text-slate-700">{openedLabel(deal)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <figcaption className="mt-2 text-xs leading-relaxed text-slate-500">
        Real deals that Toast and Square reps marked won in OpeningSignal, from our data on Nov 14, 2026. Restaurant names,
        addresses and rep names are hidden. &quot;Marked won&quot; is when the rep updated the lead, not a contract date.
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

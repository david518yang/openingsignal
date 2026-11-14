import { daysBetween, eventDate, getDeal, isLive, medianDaysLeadToWon, WON_DEALS, type DealEventKind, type WonDeal } from "@/lib/won-deals";

const fullDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const monthOnly = new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric", timeZone: "UTC" });

function formatDate(value: string): string {
  return value.length === 7 ? monthOnly.format(new Date(`${value}-15`)) : fullDate.format(new Date(value));
}

/** The vendor's logo. Toast is its wordmark; Square is its mark plus the name. */
function VendorLogo({ vendor, className = "" }: { vendor: WonDeal["vendor"]; className?: string }) {
  if (vendor === "Toast") {
    return (
      <svg role="img" aria-label="Toast" viewBox="0 0 17.99 4.753" fill="#ff4c00" className={`h-[18px] w-auto ${className}`}>
      <path d="m6.443 4.322c-.499 0-.769-.254-.769-.728v-1.39h-.174c-.083-.001-.163-.035-.221-.094s-.09-.138-.088-.22c.004-.165.141-.297.309-.298h.174v-.414c.015-.184.171-.327.359-.327s.345.142.359.327v.414h.28a.31.31 0 0 1 .301.306.31.31 0 0 1 -.301.306h-.28v1.202c0 .21.135.292.247.292h.062c.202 0 .315.132.315.304s-.107.32-.573.32z" fillRule="evenodd" />
      <path d="m8.688 4.322c-.892 0-1.431-.64-1.431-1.401 0-.755.54-1.395 1.431-1.395.898 0 1.437.64 1.437 1.395a1.36 1.36 0 0 1 -1.437 1.401zm0-2.173c-.444 0-.69.358-.69.772s.247.779.69.779.696-.358.696-.779c0-.414-.253-.772-.696-.772zm3.956 2.14h-.056c-.056 0-.309-.044-.309-.309-.185.215-.504.342-.858.342-.432 0-.943-.287-.943-.883 0-.623.511-.86.943-.86.36 0 .679.116.858.325v-.359c0-.27-.236-.447-.595-.447a1.08 1.08 0 0 0 -.606.171.27.27 0 0 1 -.129.039c-.15-.002-.27-.123-.27-.27a.28.28 0 0 1 .039-.138c.168-.265.774-.375 1.088-.375.617 0 1.184.243 1.184 1.009v1.407c.001.19-.154.346-.348.347zm-.365-1.004c-.118-.154-.342-.232-.572-.232-.281 0-.511.142-.511.403 0 .248.23.392.511.392.23 0 .454-.077.572-.232z" />
      <path d="m14.676 4.322c-.353 0-.92-.116-1.088-.354-.033-.043-.051-.095-.05-.149a.3.3 0 0 1 .297-.292c.052 0 .102.014.146.041.213.121.494.215.729.215.309 0 .455-.121.455-.287 0-.441-1.611-.083-1.611-1.131 0-.447.399-.838 1.111-.838.353 0 .836.111.988.325a.23.23 0 0 1 .045.136c-.005.148-.129.266-.28.265a.29.29 0 0 1 -.135-.033 1.26 1.26 0 0 0 -.613-.16c-.258 0-.426.116-.426.265 0 .397 1.605.066 1.605 1.141 0 .486-.421.855-1.173.855zm2.609 0c-.499 0-.769-.254-.769-.728v-1.39h-.174c-.083-.001-.163-.035-.221-.094s-.09-.138-.088-.22c.004-.165.141-.297.309-.298h.174v-.414a.36.36 0 0 1 .359-.327c.188 0 .345.142.359.327v.414h.281a.31.31 0 0 1 .301.306.31.31 0 0 1 -.301.306h-.281v1.202c0 .21.135.292.247.292h.062c.202 0 .314.132.314.304s-.106.32-.573.32z" fillRule="evenodd" />
      <path d="m4.734 3.226c.004-.295-.009-.59-.039-.883-.022-.198-.089-.452-.304-.504a.15.15 0 0 0 .084-.003c.249-.13.23-.451.142-.683-.116-.304-.391-.52-.664-.663a3.39 3.39 0 0 0 -3.237.115c-.247.152-.531.449-.406.78a.67.67 0 0 0 .147.22l.094.098c-.127.172-.22.328-.28.537-.18.63-.15 1.035-.101 1.541.031.313.134.779.495.831.294.041.613-.056.907-.091.324-.038.651-.098.979-.089.462.012.92.121 1.383.126.244.002.65.026.723-.296.069-.306.072-.624.072-.936.004-.033.004-.067.004-.099zm-.528.529c-.115.259-.44.23-.667.211l-1.015-.121c-.302-.009-.601.048-.895.113-.22.048-.527.175-.726.006-.221-.187-.26-.506-.263-.775a4.44 4.44 0 0 1 .072-.724c.027-.148.071-.292.129-.43.079-.2.196-.321.202-.315-.059-.061-.13-.094-.17-.177-.151-.315.226-.582.432-.673.721-.322 1.729-.29 2.41.123.212.129.624.572.239.793.237.112.298.45.324.69a4.19 4.19 0 0 1 -.036 1.157.5.5 0 0 1 -.037.122z" />
      </svg>
    );
  }
  return (
    <span role="img" aria-label="Square" className={`inline-flex items-center gap-1.5 text-[15px] font-semibold tracking-tight text-black ${className}`}>
      <svg aria-hidden viewBox="0 0 24 24" fill="currentColor" className="h-[17px] w-[17px]">
        <path d="M4.01 0A4.01 4.01 0 000 4.01v15.98c0 2.21 1.8 4 4.01 4.01h15.98C22.2 24 24 22.2 24 19.99V4A4.01 4.01 0 0019.99 0H4zm1.62 4.36h12.74c.7 0 1.26.57 1.26 1.27v12.74c0 .7-.56 1.27-1.26 1.27H5.63c-.7 0-1.26-.57-1.26-1.27V5.63a1.27 1.27 0 011.26-1.27zm3.83 4.35a.73.73 0 00-.73.73v5.09c0 .4.32.72.72.72h5.1a.73.73 0 00.73-.72V9.44a.73.73 0 00-.73-.73h-5.1Z" />
      </svg>
      Square
    </span>
  );
}

/** Live with a pulsing green dot once the restaurant opens; otherwise pre-open. */
function DealStatus({ deal }: { deal: WonDeal }) {
  if (isLive(deal)) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800 ring-1 ring-inset ring-emerald-200">
        <span className="relative flex h-2 w-2">
          <span aria-hidden className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75 motion-reduce:animate-none" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
        </span>
        Live
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f6f1e9] px-2 py-0.5 text-xs font-medium text-slate-600 ring-1 ring-inset ring-[#e2d9ca]">
      <span aria-hidden className="h-2 w-2 rounded-full border border-slate-400" />
      Pre-open
    </span>
  );
}

const DOT: Record<DealEventKind, string> = {
  record: "border-slate-400 bg-[#fffdf8]",
  lead: "border-emerald-600 bg-emerald-500",
  won: "border-[#17211c] bg-[#17211c]",
  open: "border-emerald-600 bg-emerald-200",
};

/** One real won deal, told as dated events. */
export function DealCaseFile({ id }: { id: string }) {
  const deal = getDeal(id);
  if (!deal) return null;
  return (
    <figure className="mt-6 rounded-xl border border-[#e2d9ca] bg-[#fffdf8] px-4 py-4 sm:px-5">
      <div className="flex items-center justify-between gap-4">
        <VendorLogo vendor={deal.vendor} />
        <DealStatus deal={deal} />
      </div>
      <p className="mt-3 text-[17px] font-semibold tracking-tight text-slate-900">{deal.name}</p>
      <p className="text-sm text-slate-600">
        {deal.concept}, {deal.place}. First record: {deal.firstSignal.toLowerCase()}.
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

/** Every won deal as a list, with the dates that matter to a rep. */
export function DealLedger() {
  const fromPlanReview = WON_DEALS.filter((deal) => /plan (review|check)/i.test(deal.firstSignal)).length;
  return (
    <figure className="mt-6">
      <p className="text-[15px] leading-relaxed text-slate-800">
        Median <strong className="font-semibold">{medianDaysLeadToWon()} days</strong> from lead to won.{" "}
        {fromPlanReview} of {WON_DEALS.length} started from a health plan review or plan check. None started from a liquor license.
      </p>
      <ul className="mt-4 divide-y divide-[#ece5d8] rounded-xl border border-[#e2d9ca] bg-[#fffdf8]">
        {WON_DEALS.map((deal) => {
          const lead = eventDate(deal, "lead")!;
          const won = eventDate(deal, "won")!;
          const opened = eventDate(deal, "open");
          return (
            <li key={deal.id} className="grid gap-3 px-4 py-4 sm:grid-cols-[5.5rem_1fr_auto] sm:items-start sm:gap-5 sm:px-5">
              <div className="flex items-center justify-between sm:block sm:pt-1">
                <VendorLogo vendor={deal.vendor} />
                <span className="sm:hidden">
                  <DealStatus deal={deal} />
                </span>
              </div>
              <div className="min-w-0">
                <p className="text-base font-semibold tracking-tight text-slate-900">{deal.name}</p>
                <p className="text-sm text-slate-600">
                  {deal.concept}, {deal.place}
                </p>
                <p className="mt-2 text-sm leading-relaxed text-slate-700">
                  <span className="text-slate-500">First record:</span> {deal.firstSignal}
                </p>
                <p className="mt-0.5 text-sm tabular-nums leading-relaxed text-slate-700">
                  Lead added {formatDate(lead)}.{" "}
                  <span className="font-semibold text-slate-900">
                    Won {formatDate(won)}, {daysBetween(lead, won)} days later.
                  </span>
                  {opened ? ` Opened ${formatDate(opened)}.` : null}
                </p>
              </div>
              <span className="hidden sm:block sm:pt-1">
                <DealStatus deal={deal} />
              </span>
            </li>
          );
        })}
      </ul>
      <figcaption className="mt-2 text-xs leading-relaxed text-slate-500">
        Real deals that Toast and Square reps won from OpeningSignal leads, from our data on Nov 14, 2026. &quot;Won&quot; is
        the day the rep marked the lead won, not a contract date.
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

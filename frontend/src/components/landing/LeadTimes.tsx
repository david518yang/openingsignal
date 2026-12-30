import { NumberTicker } from "@/components/ui/number-ticker";

/**
 * Median days between a record's own date and opening day, read from prod on
 * 2026-12-30. Sample: visible leads that opened from 2026-08-01 to 2026-12-29
 * and had that record before they opened. Update all of them together, and only
 * from prod.
 */
const LEAD_TIMES = [
  /** 457 leads. */
  { days: 178, record: "Business filing" },
  /** 255 leads. */
  { days: 105, record: "Building permit" },
  /** 464 leads. */
  { days: 76, record: "Plan check" },
  /** 949 leads. */
  { days: 61, record: "Liquor license" },
  /** 234 leads. */
  { days: 25, record: "Instagram post" },
];

export default function LeadTimes() {
  return (
    <div className="mx-auto mt-14 max-w-[1080px] sm:mt-16">
      <h3 className="text-balance text-center text-2xl font-semibold leading-tight text-[#17211c] sm:text-3xl">
        Hear about it months before opening day
      </h3>
      <dl className="mt-7 border-t border-[#d3cabb] lg:grid lg:grid-cols-5 lg:divide-x lg:divide-[#dfd7ca] lg:border-b">
        {LEAD_TIMES.map((item) => (
          <div
            key={item.record}
            className="flex items-baseline justify-between gap-4 border-b border-[#dfd7ca] py-3.5 lg:flex-col lg:justify-start lg:gap-1.5 lg:border-b-0 lg:px-5 lg:py-6"
          >
            <dt className="text-base font-medium text-[#4e584f]">{item.record}</dt>
            <dd className="whitespace-nowrap text-sm font-medium text-[#4e584f]">
              <NumberTicker
                value={item.days}
                className="mr-1.5 text-3xl font-semibold tracking-tight text-[#065f46] lg:text-[2.6rem] lg:leading-none"
              />
              days before
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-pretty text-center text-[13px] leading-relaxed text-[#6f685d]">
        Median time from each record to opening day, for leads that opened August to December 2026.
      </p>
    </div>
  );
}

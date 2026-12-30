import { cn } from "@/lib/utils";
import { industryPath } from "@/lib/industries-nav";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { LEAD_TIMES } from "./leadTimes";
import { VENDOR_WINDOWS, WEEKS_PER_MONTH } from "./vendorWindows";

const AXIS_START = -28;
const AXIS_END = 28;

function position(week: number) {
  return `${((week - AXIS_START) / (AXIS_END - AXIS_START)) * 100}%`;
}

function span(from: number, to: number) {
  return `${((to - from) / (AXIS_END - AXIS_START)) * 100}%`;
}

const TICKS = [-4, -2, 2, 4, 6];

export default function VendorWindowsSection() {
  return (
    <section className="px-4 py-20 sm:px-6 sm:py-28 lg:px-10 xl:px-14" aria-labelledby="vendor-windows-heading">
      <div className="mx-auto max-w-[1160px]">
        <div className="grid gap-4 lg:grid-cols-12 lg:items-end lg:gap-10">
          <h2
            id="vendor-windows-heading"
            className="max-w-[18ch] text-balance text-[2rem] font-semibold leading-[1.06] text-[#17211c] sm:text-5xl lg:col-span-7"
          >
            Five of seven vendor decisions close before opening day.
          </h2>
          <p className="max-w-[46ch] text-pretty text-base leading-relaxed text-[#4e584f] sm:text-lg lg:col-span-5">
            A list of open restaurants is late for most of what they buy. Find what you sell and see when owners usually pick it.
          </p>
        </div>

        <div className="relative mt-12 sm:mt-14">
          <div className="pointer-events-none absolute inset-y-0 left-0 right-0 lg:left-[12rem]" aria-hidden="true">
            <div className="absolute inset-y-0 left-1/2 w-px bg-[#17211c]" />
            <div
              className="absolute inset-y-0 border-l border-dashed border-[#047857]"
              style={{ left: position(-LEAD_TIMES.businessFiling / 7) }}
            />
          </div>

          <div className="relative h-12 text-[12px] font-semibold leading-tight sm:text-[13px] lg:ml-[12rem]">
            <span
              className="absolute top-0 bg-[#f6f1e9] pl-2 text-[#047857]"
              style={{ left: position(-LEAD_TIMES.businessFiling / 7) }}
            >
              First filing
            </span>
            <span className="absolute left-1/2 top-0 bg-[#f6f1e9] pl-2 text-[#17211c]">Opening day</span>
          </div>

          <ul className="relative">
            {VENDOR_WINDOWS.map((row) => {
              const early = row.endWeek < 0;

              return (
                <li key={row.slug} className="border-t border-[#ded7ca] last:border-b">
                  <Link
                    href={industryPath(row.slug)}
                    className="group block rounded-sm py-3 outline-offset-2 transition-colors hover:bg-[#fffdf8]/80 focus-visible:outline-2 focus-visible:outline-[#047857] lg:flex lg:items-center lg:py-3.5"
                  >
                    <span className="flex items-baseline justify-between gap-3 lg:w-[12rem] lg:shrink-0 lg:pl-2">
                      <span className="inline-flex items-center gap-1.5 bg-[#f6f1e9] pr-2 text-[15px] font-semibold text-[#17211c] group-hover:bg-transparent lg:bg-transparent">
                        {row.label}
                        <ArrowRight
                          className="h-3.5 w-3.5 text-[#047857] opacity-60 transition-transform group-hover:translate-x-0.5 lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-visible:opacity-100"
                          aria-hidden="true"
                        />
                      </span>
                      <span className="bg-[#f6f1e9] pl-2 text-right text-[12px] text-[#4e584f] lg:hidden">{row.timing}</span>
                    </span>
                    <span className="relative mt-2 block h-7 lg:mt-0 lg:h-9 lg:flex-1">
                      <span
                        className={cn(
                          "absolute inset-y-0 rounded-[0.5rem] transition-colors",
                          early
                            ? "bg-[#047857] group-hover:bg-[#065f46]"
                            : "border border-[#b9b2a2] bg-[#e6dfd0]",
                        )}
                        style={{ left: position(row.startWeek), width: span(row.startWeek, row.endWeek) }}
                      />
                      <span
                        className="absolute inset-y-0 hidden items-center whitespace-nowrap bg-[#f6f1e9] px-2 text-[13px] text-[#4e584f] group-hover:bg-transparent lg:flex"
                        style={
                          early
                            ? { left: `calc(50% + 0.5rem)` }
                            : { right: `calc(100% - ${position(Math.min(row.startWeek, 0))} + 0.35rem)` }
                        }
                      >
                        {row.timing}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>

          <div className="relative mt-2 h-5 text-[12px] tabular-nums text-[#5c625a] lg:ml-[12rem]" aria-hidden="true">
            {TICKS.map((month) => (
              <span
                key={month}
                className="absolute -translate-x-1/2 whitespace-nowrap"
                style={{ left: position(month * WEEKS_PER_MONTH) }}
              >
                {Math.abs(month)} mo
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

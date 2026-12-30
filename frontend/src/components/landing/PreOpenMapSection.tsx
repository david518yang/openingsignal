"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { LEAD_TOTALS } from "./leadTimes";
import preOpenMap from "./preOpenMap.generated.json";
import { MAP_VIEW_BOX, NATION_PATH, STATE_BORDERS_PATH } from "./preOpenMapOutline";

const AS_OF = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" }).format(
  new Date(preOpenMap.asOf),
);

/** 40 miles at the map's scale. */
const METRO_RADIUS = 13;

export default function PreOpenMapSection() {
  const [activeName, setActiveName] = useState(preOpenMap.metros[0].name);
  const active = preOpenMap.metros.find((metro) => metro.name === activeName) ?? preOpenMap.metros[0];
  const labelLeft = active.x > 700;

  return (
    <section className="bg-[#16281d] px-4 py-20 text-[#f6f1e9] sm:px-6 sm:py-28 lg:px-10 xl:px-14" aria-labelledby="pre-open-map-heading">
      <div className="mx-auto max-w-[1160px]">
        <h2
          id="pre-open-map-heading"
          className="max-w-[20ch] text-balance text-[2rem] font-semibold leading-[1.06] sm:text-5xl"
        >
          {LEAD_TOTALS.preOpen}+ places on our map haven&rsquo;t opened yet.
        </h2>
        <p className="mt-4 max-w-[56ch] text-pretty text-base leading-relaxed text-[#c9d6cc] sm:text-lg">
          Each dot is an area with openings on the way. We added {LEAD_TOTALS.newLast30Days}+ leads in the last 30 days.
        </p>

        <div className="mt-8 grid gap-8 lg:grid-cols-12 lg:items-center lg:gap-10">
          <svg
            viewBox={MAP_VIEW_BOX}
            className="h-auto w-full lg:col-span-9"
            role="img"
            aria-label={`Map of the United States with a dot for each area that has pre-opening leads. ${active.name} has ${active.count}.`}
          >
            <path d={NATION_PATH} fill="#20382a" />
            <path d={STATE_BORDERS_PATH} fill="none" stroke="#3a5745" strokeWidth="0.75" />
            <g fill="#34d399" fillOpacity="0.72">
              {preOpenMap.cells.map(([x, y, count]) => (
                <circle key={`${x}-${y}`} cx={x} cy={y} r={Math.max(1.5, Math.sqrt(count) * 0.8)} />
              ))}
            </g>
            <g
              className="transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none"
              style={{ transform: `translate(${active.x}px, ${active.y}px)` }}
            >
              <circle r={METRO_RADIUS + 9} fill="none" stroke="#fffdf8" strokeWidth="2" />
              <text
                x={labelLeft ? -30 : 30}
                y="6"
                textAnchor={labelLeft ? "end" : "start"}
                fontSize="19"
                fontWeight="700"
                fill="#fffdf8"
                stroke="#16281d"
                strokeWidth="5"
                paintOrder="stroke"
              >
                {active.name}
              </text>
            </g>
          </svg>

          <div className="lg:col-span-3">
            <ul className="grid grid-cols-2 gap-x-6 lg:grid-cols-1">
              {preOpenMap.metros.map((metro) => (
                <li key={metro.name}>
                  <button
                    type="button"
                    aria-pressed={metro.name === active.name}
                    onClick={() => setActiveName(metro.name)}
                    onFocus={() => setActiveName(metro.name)}
                    onMouseEnter={() => setActiveName(metro.name)}
                    className={cn(
                      "flex min-h-11 w-full items-baseline justify-between gap-3 border-b border-white/15 py-2.5 text-left text-sm outline-offset-2 transition-colors focus-visible:outline-2 focus-visible:outline-[#34d399] lg:min-h-0 lg:py-2",
                      metro.name === active.name ? "text-white" : "text-[#b9c8bd]",
                    )}
                  >
                    <span className="font-medium">{metro.name}</span>
                    <span
                      className={cn(
                        "font-semibold tabular-nums",
                        metro.name === active.name && "text-[#34d399]",
                      )}
                    >
                      {metro.count.toLocaleString("en-US")}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <Link
              href="/coverage"
              className="group mt-6 inline-flex items-center gap-2 rounded-[0.86rem] bg-[#f6f1e9] px-5 py-3 text-sm font-semibold text-[#17211c] transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#34d399]"
            >
              Check your ZIP codes
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
        <p className="mt-6 text-[13px] text-[#a9bbaf]">
          Pre-opening leads within 40 miles of each city, on {AS_OF}.
        </p>
      </div>
    </section>
  );
}

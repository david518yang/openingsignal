"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { cn } from "@/lib/utils";
import leadsAddedMap from "./leadsAddedMap.generated.json";
import { MAP_VIEW_BOX, NATION_PATH, STATE_BORDERS_PATH } from "./leadsAddedMapOutline";

const RING_RADIUS = 34;

const LABEL_OFFSET = 14;

/** Offsets that keep a name off a large dot or a neighbor. Negative puts it on the left. */
const LABEL_OFFSETS = new Map([
  ["Austin", -14],
  ["Tampa", -14],
  ["Los Angeles", 26],
  ["New York", 38],
  ["Philadelphia", 28],
]);

export default function LeadsAddedMapSection() {
  const [activeName, setActiveName] = useState(leadsAddedMap.metros[0].name);
  const active = leadsAddedMap.metros.find((metro) => metro.name === activeName) ?? leadsAddedMap.metros[0];
  const isActiveInEast = active.x > 600;

  return (
    <section
      className="bg-[#16281d] px-4 py-16 text-[#f6f1e9] sm:px-6 sm:py-20 lg:px-10 xl:px-14"
      aria-labelledby="leads-added-title"
    >
      <div className="mx-auto max-w-[1000px]">
        <h2
          id="leads-added-title"
          className="text-balance text-center text-2xl font-semibold leading-tight tracking-[-0.02em] sm:text-4xl"
        >
          New leads in the past month
        </h2>
        <svg
          viewBox={MAP_VIEW_BOX}
          className="mt-8 h-auto w-full overflow-visible sm:mt-10"
          role="img"
          aria-label={`Map of the United States with a dot for each area where leads were added in the past month. ${active.name} has ${active.count}.`}
        >
          <path d={NATION_PATH} fill="#20382a" />
          <path d={STATE_BORDERS_PATH} fill="none" stroke="#3a5745" strokeWidth="0.75" />
          <g fill="#34d399" fillOpacity="0.62">
            {leadsAddedMap.cells.map(([x, y, count]) => (
              <circle key={`${x}-${y}`} cx={x} cy={y} r={Math.max(4.2, Math.sqrt(count) * 1.9)} />
            ))}
          </g>
          <g
            className="hidden sm:block"
            fontSize="14"
            fontWeight="600"
            stroke="#16281d"
            strokeWidth="4"
            strokeLinejoin="round"
            paintOrder="stroke"
          >
            {leadsAddedMap.metros.map((metro) => {
              const offset = LABEL_OFFSETS.get(metro.name) ?? LABEL_OFFSET;

              return (
                <text
                  key={metro.name}
                  x={metro.x + offset}
                  y={metro.y + 5}
                  textAnchor={offset < 0 ? "end" : "start"}
                  fill="#f6f1e9"
                >
                  {metro.name}
                </text>
              );
            })}
          </g>
          <g
            className="transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none"
            style={{ transform: `translate(${active.x}px, ${active.y}px)` }}
          >
            <circle r={RING_RADIUS} fill="none" stroke="#fffdf8" strokeWidth="2.5" />
            <text
              className="sm:hidden"
              x={isActiveInEast ? -44 : 44}
              y="12"
              textAnchor={isActiveInEast ? "end" : "start"}
              fontSize="36"
              fontWeight="700"
              fill="#fffdf8"
              stroke="#16281d"
              strokeWidth="9"
              strokeLinejoin="round"
              paintOrder="stroke"
            >
              {active.name}
            </text>
          </g>
        </svg>

        <ul className="mt-8 grid grid-cols-2 gap-x-6 sm:mt-10 sm:grid-cols-4 lg:grid-cols-5 lg:gap-x-8">
          {leadsAddedMap.metros.map((metro) => (
            <li key={metro.name}>
              <button
                type="button"
                aria-pressed={metro.name === active.name}
                onClick={() => setActiveName(metro.name)}
                onFocus={() => setActiveName(metro.name)}
                onMouseEnter={() => setActiveName(metro.name)}
                className={cn(
                  "flex min-h-11 w-full items-baseline justify-between gap-2 border-b border-white/15 py-2.5 text-left text-sm outline-offset-2 transition-colors focus-visible:outline-2 focus-visible:outline-[#34d399] lg:min-h-0",
                  metro.name === active.name ? "text-white" : "text-[#b9c8bd]",
                )}
              >
                <span className="whitespace-nowrap font-medium">{metro.name}</span>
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
        <div className="mt-8 flex justify-center">
          <Link
            href="/coverage"
            className="group inline-flex items-center gap-2 rounded-[0.86rem] bg-[#f6f1e9] px-5 py-3 text-sm font-semibold text-[#17211c] transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#34d399]"
          >
            Check your ZIP codes
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}

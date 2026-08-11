"use client";

import { useMemo } from "react";
import { ChevronRight } from "lucide-react";

import { scrapedDetailRows } from "@/lib/scraped-details";

/**
 * Everything the scraper found that the card above did not say, collapsed.
 *
 * The card keeps its edit; the reader keeps the option to see the whole
 * record. It is deliberately generic: a new scraper field appears here the day
 * it lands, with no card change. The suppression rules live in
 * `@/lib/scraped-details` so they can be tested without mounting React.
 */
export interface ScrapedDetailsProps {
  /** The raw evidence record behind the card. */
  record: unknown;
  /** Field names the card already rendered. */
  shown?: readonly string[];
  /** Values the card already rendered, in any field. Suppresses a repeat under
   *  a different key name — portals store the same address three ways. */
  shownValues?: readonly (string | null | undefined)[];
  label?: string;
}

export function ScrapedDetails({
  record,
  shown = [],
  shownValues = [],
  label = "All scraped fields",
}: ScrapedDetailsProps) {
  const rows = useMemo(
    () => scrapedDetailRows(record, shown, shownValues),
    [record, shown, shownValues]
  );

  if (rows.length === 0) return null;

  return (
    <details className="group/details mt-1.5">
      <summary className="flex cursor-pointer list-none items-center gap-1 text-[10px] font-medium text-slate-400 transition-colors hover:text-slate-600 [&::-webkit-details-marker]:hidden">
        <ChevronRight className="h-3 w-3 shrink-0 transition-transform group-open/details:rotate-90" />
        <span>
          {label}
          <span className="ml-1 tabular-nums text-slate-300">({rows.length})</span>
        </span>
      </summary>
      <dl className="mt-1.5 grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)] gap-x-3 gap-y-1 rounded-md border border-slate-100 bg-slate-50/70 px-2.5 py-2">
        {rows.map((row) => (
          <div key={row.key} className="contents">
            <dt className="truncate text-[10px] leading-relaxed text-slate-400" title={row.label}>
              {row.label}
            </dt>
            <dd className="min-w-0 break-words text-[10px] leading-relaxed text-slate-700">
              {row.url ? (
                <a
                  href={row.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-700 hover:underline"
                >
                  {row.value.replace(/^https?:\/\/(www\.)?/i, "")}
                </a>
              ) : (
                row.value
              )}
            </dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

export default ScrapedDetails;

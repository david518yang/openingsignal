"use client";

import { useMemo } from "react";
import { ChevronRight } from "lucide-react";

import { scrapedDetailRows } from "@/lib/scraped-details";
import { isNoLinkUrl } from "@/lib/customer-source-links";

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

  // Closed, this is one 10px line: the cost of offering the whole record is a
  // single row of the card. The count does the label's work, so the label
  // shrinks to the count itself and the full wording moves to screen readers.
  return (
    <details className="group/details mt-1">
      <summary className="inline-flex cursor-pointer list-none items-center gap-0.5 rounded text-[10px] leading-[1.5] text-slate-400 transition-colors hover:text-slate-600 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-slate-300 [&::-webkit-details-marker]:hidden">
        <ChevronRight className="h-2.5 w-2.5 shrink-0 transition-transform group-open/details:rotate-90" />
        <span className="tabular-nums">
          {rows.length} more {rows.length === 1 ? "field" : "fields"}
        </span>
        <span className="sr-only">{label}</span>
      </summary>
      <dl className="mt-1 grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)] gap-x-2 gap-y-[3px] rounded-md bg-slate-50 px-2 py-1.5 ring-1 ring-inset ring-slate-100">
        {rows.map((row) => (
          <div key={row.key} className="contents">
            <dt
              className="truncate text-[10px] leading-[1.5] text-slate-400"
              title={row.label}
            >
              {row.label}
            </dt>
            <dd className="min-w-0 break-words text-[10px] leading-[1.5] text-slate-600">
              {row.url && !isNoLinkUrl(row.url) ? (
                <a
                  href={row.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-slate-700 underline decoration-slate-300 underline-offset-2 hover:text-slate-900"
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

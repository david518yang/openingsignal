import Link from "next/link";
import {
  areaCities,
  coverageMetroPath,
  coverageStatePath,
  coverageStates,
  metrosForState,
  type CoverageState,
  type StateLeadTotals,
} from "./coverage-states";

const MAX_CITIES = 5;

function formatCount(value: number): string {
  return value.toLocaleString("en-US");
}

/**
 * Compact state summary below the coverage map: areas, their main cities and
 * lead counts. It follows the selected state tab.
 */
export default function CoverageStateDetails({ state, totals }: { state: CoverageState; totals: StateLeadTotals }) {
  const metroSlugs = new Map(metrosForState(state).map((metro) => [metro.area.id, metro.slug]));

  return (
    <section
      aria-labelledby="state-details-heading"
      className="scroll-mt-24 border-t border-slate-200 bg-white px-4 py-12 text-slate-900 sm:px-6"
      id="state-details"
    >
      <div className="mx-auto max-w-3xl">
        <h2 className="text-2xl font-semibold tracking-tight" id="state-details-heading">
          Pre-opening restaurants in {state.label}
        </h2>
        <p className="mt-1.5 text-sm text-slate-500">
          {totals.asOf === null
            ? ""
            : `${formatCount(totals.visible)} leads · ${formatCount(totals.new30)} new in 30 days · `}
          From permits, liquor licenses and business filings.
        </p>

        <ul className="mt-6 divide-y divide-slate-100 border-y border-slate-200">
          {state.areas.map((area) => {
            const metroSlug = metroSlugs.get(area.id);
            const cities = areaCities(area).slice(0, MAX_CITIES).join(", ");

            return (
              <li className="flex items-start justify-between gap-4 py-3" key={area.id}>
                <div className="min-w-0">
                  {metroSlug ? (
                    <Link
                      className="font-medium text-slate-900 hover:text-[#157a45] hover:underline"
                      href={coverageMetroPath(state.slug, metroSlug)}
                    >
                      {area.name}
                    </Link>
                  ) : (
                    <span className="font-medium">{area.name}</span>
                  )}
                  {cities ? <p className="mt-0.5 truncate text-sm text-slate-500">{cities}</p> : null}
                </div>
                {area.leads ? (
                  <div className="shrink-0 text-right">
                    <p className="font-semibold tabular-nums">{formatCount(area.leads.visible)}</p>
                    <p className="text-xs text-slate-500">+{formatCount(area.leads.new30)} in 30 days</p>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>

        <nav aria-label="Other states" className="mt-8 text-sm">
          <span className="text-slate-500">Other states: </span>
          {coverageStates().flatMap((other) =>
            other.id === state.id
              ? []
              : [
                  <Link
                    className="mr-3 inline-block text-slate-600 hover:text-slate-900 hover:underline"
                    href={coverageStatePath(other.slug)}
                    key={other.id}
                  >
                    {other.label}
                  </Link>,
                ],
          )}
        </nav>
      </div>
    </section>
  );
}

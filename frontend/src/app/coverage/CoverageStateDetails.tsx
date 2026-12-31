import Link from "next/link";
import {
  clientAreaCities,
  coverageMetroPath,
  coverageStatePath,
  stateSlug,
  type ClientCoverageArea,
} from "./coverage-ui-helpers";

const MAX_CITIES = 5;

export type CoverageDetailsState = {
  id: string;
  label: string;
  slug: string;
  areas: readonly ClientCoverageArea[];
};

export type CoverageStateLinkItem = {
  id: string;
  label: string;
  slug: string;
};

/**
 * Compact state summary below the coverage map: areas and their main
 * cities. It follows the selected state tab.
 */
export default function CoverageStateDetails({
  state,
  allStates,
}: {
  state: CoverageDetailsState;
  allStates: readonly CoverageStateLinkItem[];
}) {
  const hasMultipleAreas = state.areas.length >= 2;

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
          From permits, liquor licenses and business filings.
        </p>

        <ul className="mt-6 divide-y divide-slate-100 border-y border-slate-200">
          {state.areas.map((area) => {
            const metroSlug = hasMultipleAreas ? stateSlug(area.name) : null;
            const cities = clientAreaCities(area, MAX_CITIES).join(", ");

            return (
              <li className="py-3" key={area.id}>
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
              </li>
            );
          })}
        </ul>

        <nav aria-label="Other states" className="mt-8 text-sm">
          <span className="text-slate-500">Other states: </span>
          {allStates.flatMap((other) =>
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

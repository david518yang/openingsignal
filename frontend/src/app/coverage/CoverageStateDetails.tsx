import Link from "next/link";
import {
  coverageMetroPath,
  coverageStatePath,
  coverageStates,
  metrosForState,
  stateAreaRows,
  stateCountLine,
  stateFaqs,
  stateIntro,
  stateStatusLines,
  type CoverageState,
  type StateLeadTotals,
} from "./coverage-states";

const linkClass = "font-medium text-[#157a45] underline underline-offset-2";

/**
 * Visible state text below the coverage map: what /coverage/<state> says to
 * readers and search engines. It follows the selected state tab.
 */
export default function CoverageStateDetails({ state, totals }: { state: CoverageState; totals: StateLeadTotals }) {
  const countLine = stateCountLine(totals);
  const [head, ...rows] = stateAreaRows(state);
  const metros = metrosForState(state);

  return (
    <section
      aria-labelledby="state-details-heading"
      className="scroll-mt-24 border-t border-slate-200 bg-white px-4 pb-16 pt-12 text-slate-900 sm:px-6"
      id="state-details"
    >
      <div className="mx-auto max-w-3xl">
        <h2 className="text-[1.75rem] font-semibold leading-tight tracking-tight" id="state-details-heading">
          Pre-opening restaurants in {state.label}
        </h2>
        <p className="mt-4 text-lg leading-relaxed text-slate-700">{stateIntro(state)}</p>
        {countLine ? <p className="mt-3 text-xs text-slate-500">{countLine}</p> : null}

        <h3 className="mt-10 text-xl font-semibold tracking-tight">{state.label} coverage by area</h3>
        <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-[13px] text-slate-500">
              <tr>
                {head.map((cell) => (
                  <th className="px-4 py-3 font-medium" key={cell} scope="col">
                    {cell}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((row) => (
                <tr key={row[0]}>
                  {row.map((cell, index) => (
                    <td className="px-4 py-3 align-top text-slate-700" key={head[index]}>
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {metros.length > 0 ? (
          <ul className="mt-4 list-disc space-y-1.5 pl-5 leading-relaxed text-slate-700">
            {metros.map((metro) => (
              <li key={metro.slug}>
                <Link className={linkClass} href={coverageMetroPath(state.slug, metro.slug)}>
                  New restaurants opening in {metro.area.name}
                </Link>
              </li>
            ))}
          </ul>
        ) : null}

        <h3 className="mt-10 text-xl font-semibold tracking-tight">
          How OpeningSignal finds new restaurants in {state.label}
        </h3>
        <p className="mt-3 leading-relaxed text-slate-700">
          A restaurant files permits and license applications months before it opens. We check those records in{" "}
          {state.label} every day, match them to a business, and list it as a pre-opening lead with the record that
          shows it.
        </p>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 leading-relaxed text-slate-700">
          {stateStatusLines(state).map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>

        <h3 className="mt-10 text-xl font-semibold tracking-tight">Questions</h3>
        <dl className="mt-4 divide-y divide-slate-200 border-y border-slate-200">
          {stateFaqs(state, totals).map((faq) => (
            <div className="py-4" key={faq.question}>
              <dt className="font-medium text-slate-900">{faq.question}</dt>
              <dd className="mt-1.5 leading-relaxed text-slate-600">{faq.answer}</dd>
            </div>
          ))}
        </dl>

        <p className="mt-10 leading-relaxed text-slate-700">
          Pro is $50 a month for 30 ZIP codes, with a 14-day free trial.{" "}
          <Link className={linkClass} href="/pricing">
            See pricing
          </Link>
          .
        </p>

        <nav aria-label="Other states" className="mt-10">
          <p className="text-sm font-medium text-slate-500">Other states</p>
          <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
            {coverageStates().flatMap((other) =>
              other.id === state.id
                ? []
                : [
                    <li key={other.id}>
                      <Link
                        className="text-slate-700 underline decoration-slate-300 underline-offset-4 hover:text-slate-900"
                        href={coverageStatePath(other.slug)}
                      >
                        {other.label}
                      </Link>
                    </li>,
                  ],
            )}
          </ul>
        </nav>
      </div>
    </section>
  );
}

import Link from "next/link";
import { ArrowUpRight, Building2, Database } from "lucide-react";
import { Button } from "@/components/ui/button";
import { coverageAreas } from "./coverage-data";

const previewAreas = coverageAreas.slice(0, 5);

const statusStyles = {
  Live: "border-[#b7d9c2] bg-[#eef8f0] text-[#24513a]",
  Expanding: "border-[#d6dce5] bg-[#f3f6f8] text-[#4e5965]",
};

export default function CoveragePreviewSection() {
  return (
    <section className="border-b border-[#e1d9cd] bg-[#f6f1e9] px-4 py-14 sm:px-6 sm:py-16 lg:px-10 xl:px-14">
      <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] lg:items-start">
        <div className="max-w-xl">
          <h2 className="text-[2rem] font-semibold leading-[1.05] tracking-normal text-[#17211c] sm:text-[2.75rem]">
            County-level market research without the manual list building.
          </h2>
          <p className="mt-5 max-w-lg text-base leading-7 text-[#60675c] sm:text-lg">
            OpeningSignal watches county and city portals, filings, licenses,
            and local web signals that reveal restaurant openings before they
            reach generic sales databases.
          </p>

          <div className="mt-7">
            <Button
              asChild
              className="group h-auto rounded-[0.9rem] bg-[#17211c] px-5 py-3 text-sm font-semibold text-white shadow-[0_16px_30px_rgba(24,33,28,0.16)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#243229]"
            >
              <Link href="/coverage">
                View Coverage
                <ArrowUpRight
                  size={16}
                  className="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                />
              </Link>
            </Button>
          </div>
        </div>

        <div className="rounded-[1.35rem] border border-[#ded7ca] bg-[#fffdf8] p-4 shadow-[0_24px_70px_rgba(36,42,38,0.08)] sm:p-5">
          <div className="space-y-3">
            {previewAreas.map((area) => (
              <Link
                href="/coverage"
                key={area.name}
                className="group block rounded-[1rem] border border-[#eee7dd] bg-[#fbf8f2] px-4 py-4 transition duration-200 hover:border-[#d7cbbb] hover:bg-white"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-[#17211c]">
                      {area.name}
                    </h3>
                    <p className="mt-1 text-xs font-medium text-[#756f63]">
                      {area.coverage} · {area.refresh}
                    </p>
                  </div>
                  <span
                    className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${
                      statusStyles[area.status]
                    }`}
                  >
                    {area.status}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-md border border-[#cfe2d4] bg-[#eef8f0] px-2 py-1 text-[0.68rem] font-semibold leading-none text-[#24513a]">
                    <Database className="h-3 w-3" aria-hidden="true" />
                    {area.zipPoints.length} ZIPs
                  </span>
                  {area.territories.slice(0, 4).map((territory) => (
                    <span
                      key={territory.name}
                      className="rounded-md border border-[#e2d9cc] bg-[#fffdf8] px-2 py-1 text-[0.68rem] font-medium leading-none text-[#60675c]"
                    >
                      {territory.name}
                    </span>
                  ))}
                  {area.territories.length > 4 ? (
                    <span className="rounded-md border border-[#e2d9cc] bg-[#fffdf8] px-2 py-1 text-[0.68rem] font-medium leading-none text-[#60675c]">
                      +{area.territories.length - 4}
                    </span>
                  ) : null}
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {area.departments.slice(0, 3).map((source) => (
                    <span
                      key={source}
                      className="inline-flex items-center gap-1 rounded-md border border-[#e2d9cc] bg-[#fffdf8] px-2 py-1 text-[0.66rem] font-medium leading-none text-[#60675c]"
                    >
                      <Building2 className="h-3 w-3 text-[#315748]" aria-hidden="true" />
                      {source}
                    </span>
                  ))}
                  {area.departments.length > 3 ? (
                    <span className="rounded-md border border-[#e2d9cc] bg-[#fffdf8] px-2 py-1 text-[0.66rem] font-medium leading-none text-[#60675c]">
                      +{area.departments.length - 3} departments
                    </span>
                  ) : null}
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

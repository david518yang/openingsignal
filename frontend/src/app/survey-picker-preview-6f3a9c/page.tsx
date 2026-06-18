"use client";

import { useState } from "react";
import CompanySelect from "@/components/onboarding/CompanySelect";
import { Label } from "@/components/ui/label";

const EXAMPLE_COMPANIES = [
  "Resy (Amex)",
  "Tock",
  "OpenTable",
  "US Foods",
  "Restaurant365",
  "ChowNow",
];

export default function SurveyPickerPreviewPage() {
  const [companyName, setCompanyName] = useState("");

  return (
    <main className="min-h-screen bg-[#f6f1e9] px-4 py-10 text-[#17211c] sm:px-6">
      <section className="mx-auto flex min-h-[calc(100vh-5rem)] w-full max-w-[42rem] items-center">
        <div className="w-full rounded-[1.25rem] border border-[#ded7ca] bg-[#fffdf8] p-5 shadow-[0_20px_58px_rgba(36,42,38,0.1)] sm:p-6">
          <div className="mb-6 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-normal text-[#7b7469]">
                OpeningSignal
              </p>
              <h1 className="mt-2 text-[1.8rem] font-semibold leading-tight tracking-normal sm:text-[2.2rem]">
                Company picker preview
              </h1>
            </div>
            <div className="hidden rounded-full border border-[#ded7ca] bg-white px-3 py-1.5 text-xs font-semibold text-[#60675c] sm:block">
              Temporary
            </div>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="company-name" className="font-semibold">
              Company name
            </Label>
            <CompanySelect value={companyName} onChange={setCompanyName} />
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            {EXAMPLE_COMPANIES.map((company) => (
              <button
                key={company}
                type="button"
                onClick={() => setCompanyName(company)}
                className="rounded-full border border-[#ded7ca] bg-white px-3 py-2 text-sm font-semibold text-[#4f594f] transition-colors hover:border-[#c7bdad] hover:bg-[#fffdf8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#10B981] focus-visible:ring-offset-2"
              >
                {company}
              </button>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}

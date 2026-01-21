"use client";

import ScannerAnimation from "./ScannerAnimation";
import EnrichmentAnimation from "./EnrichmentAnimation";
import LeadDetailCard from "./LeadDetailCard";

export default function WhatItDoesSection() {
  const features = [
    {
      title: "Restaurants surface\nas soon as permits are filed",
      description:
        "Daily monitoring of permit filings, health pre-inspections, and alcohol license applications\nacross LA County",
      visual: "scanner",
    },
    {
      title: "All the paperwork, connected",
      description:
        "Registrations · Permits · Inspections · Licenses\nAll connected, so you see the full opening timeline in one place",
      visual: "detail",
    },
    {
      title: "Direct contact to decision makers",
      description:
        "Verified names, emails, and phone numbers attached to every lead. Export ready for your CRM",
      visual: "enrichment",
    },
  ];

  return (
    <section className="py-12 sm:py-16">
      <div className="w-[90%] sm:w-[65%] mx-auto">
        <div className="space-y-12 sm:space-y-16">
          {features.map((feature, index) => {
            const isOdd = index % 2 === 1;

            return (
              <div
                key={index}
                className="grid grid-cols-1 md:grid-cols-[1fr_1fr] gap-6 md:gap-6 items-center"
              >
                {/* Left side */}
                <div className={`${isOdd ? "flex justify-center md:justify-end" : "flex justify-center md:justify-end"}`}>
                  {isOdd ? (
                    <>
                      {feature.visual === "scanner" && <ScannerAnimation />}
                      {feature.visual === "detail" && <LeadDetailCard />}
                      {feature.visual === "enrichment" && <EnrichmentAnimation />}
                    </>
                  ) : (
                    <div className="max-w-[400px] text-center md:text-right">
                      <h3 className="text-lg sm:text-xl font-semibold text-slate-900 mb-2 whitespace-pre-line">
                        {feature.title}
                      </h3>
                      <p className="text-slate-600 text-sm sm:text-base leading-relaxed whitespace-pre-line">
                        {feature.description}
                      </p>
                    </div>
                  )}
                </div>

                {/* Right side */}
                <div className={`${isOdd ? "" : "flex justify-center md:justify-start"}`}>
                  {isOdd ? (
                    <div className="max-w-[400px] text-center md:text-left">
                      <h3 className="text-lg sm:text-xl font-semibold text-slate-900 mb-2 whitespace-pre-line">
                        {feature.title}
                      </h3>
                      <p className="text-slate-600 text-sm sm:text-base leading-relaxed whitespace-pre-line">
                        {feature.description}
                      </p>
                    </div>
                  ) : (
                    <>
                      {feature.visual === "scanner" && <ScannerAnimation />}
                      {feature.visual === "detail" && <LeadDetailCard />}
                      {feature.visual === "enrichment" && <EnrichmentAnimation />}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

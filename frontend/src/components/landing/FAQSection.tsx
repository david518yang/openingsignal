"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

const faqs = [
  {
    question: "How often is data updated?",
    answer:
      "Our data is updated daily. We monitor public records across supported markets, including business filings, health permits, liquor licenses, and building permits, to surface new restaurant leads as soon as they appear.",
  },
  {
    question: "What geographies do you cover?",
    answer:
      "Live coverage includes Los Angeles, Orange County, San Diego, the Bay Area, the Inland Empire, Dallas-Fort Worth, Houston, Austin, San Antonio, South Florida, Tampa Bay, Orlando, Chicago, Atlanta, New York City, Seattle and Denver. Nashville, Colorado Springs, Boulder and Fort Collins, the Chicago suburbs and other markets are expanding. Open Coverage for the ZIP-level map, each area's status and the markets coming next.",
  },
  {
    question: "Can I try it before committing?",
    answer:
      "Absolutely. Pro includes a free first month. After a demo, Max includes a 14-day trial so you can see the quality of leads in your territory before committing.",
  },
];

export default function FAQSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const toggle = (index: number) => {
    setOpenIndex(openIndex === index ? null : index);
  };

  return (
    <div className="mt-8 max-w-2xl mx-auto">
      <h2 className="text-lg font-bold text-center text-slate-900 mb-4">
        FAQ
      </h2>
      <div className="space-y-2">
        {faqs.map((faq, index) => (
          <div
            key={index}
            className="border border-slate-200 rounded-lg bg-white overflow-hidden"
          >
            <button
              onClick={() => toggle(index)}
              className="w-full flex items-center justify-between px-3 py-2.5 text-left hover:bg-slate-50 transition"
            >
              <span className="font-medium text-slate-900 text-sm">{faq.question}</span>
              <ChevronDown
                className={`w-4 h-4 text-slate-500 transition-transform flex-shrink-0 ${
                  openIndex === index ? "rotate-180" : ""
                }`}
              />
            </button>
            {openIndex === index && (
              <div className="px-3 pb-3 text-slate-600 text-xs leading-relaxed">
                {faq.answer}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

"use client";

import Link from "next/link";
import { ArrowUpRight, Calendar } from "lucide-react";

interface FinalCTASectionProps {
  calendlyUrl?: string;
}

export default function FinalCTASection({
  calendlyUrl = "#",
}: FinalCTASectionProps) {
  return (
    <section className="py-12 sm:py-16 px-4 sm:px-8">
      <div className="max-w-3xl mx-auto text-center">
        <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mb-3">
          Get early access to every new restaurant lead
        </h2>
        <p className="text-slate-600 mb-6 text-sm sm:text-base">
          Stop losing deals to faster reps.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link
            href="/sign-up"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#10B981] px-6 py-2.5 text-sm font-semibold text-white transition-all hover:bg-emerald-400"
          >
            Start Free
            <ArrowUpRight size={16} />
          </Link>
          <a
            href={calendlyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-6 py-2.5 text-sm font-semibold text-slate-700 transition-all hover:border-slate-400"
          >
            Book Demo
            <Calendar size={16} />
          </a>
        </div>
      </div>
    </section>
  );
}

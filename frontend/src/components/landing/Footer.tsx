import Link from "next/link";
import { INDUSTRY_NAV_ITEMS, industryPath } from "@/lib/industries-nav";

const industries = INDUSTRY_NAV_ITEMS.map((industry) => ({
  label: industry.label,
  route: industryPath(industry.slug),
}));

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-slate-200 bg-white py-6 sm:py-10 px-4 sm:px-8">
      <div className="max-w-5xl mx-auto">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 sm:gap-8">
          {/* Brand */}
          <div className="col-span-2 sm:col-span-1 flex flex-col items-start gap-2">
            <Link
              href="/"
              className="text-lg font-bold tracking-tight text-slate-900"
            >
              OpeningSignal
            </Link>
            <p className="text-xs text-slate-500">
              Pre-open leads for sales teams
            </p>
          </div>

          {/* Industries */}
          <nav aria-label="Industries" className="flex flex-col items-start gap-3">
            <p className="text-xs sm:text-sm font-semibold text-slate-900">
              Industries
            </p>
            <div className="flex flex-col items-start gap-2">
              {industries.map((industry) => (
                <Link
                  key={industry.route}
                  href={industry.route}
                  className="text-xs sm:text-sm text-slate-600 hover:text-slate-900 transition"
                >
                  {industry.label}
                </Link>
              ))}
            </div>
          </nav>

          {/* Links */}
          <nav aria-label="Company" className="flex flex-col items-start gap-3">
            <p className="text-xs sm:text-sm font-semibold text-slate-900">
              Company
            </p>
            <div className="flex flex-col items-start gap-2">
              <Link
                href="/coverage"
                className="text-xs sm:text-sm text-slate-600 hover:text-slate-900 transition"
              >
                Coverage
              </Link>
              <Link
                href="/pricing"
                className="text-xs sm:text-sm text-slate-600 hover:text-slate-900 transition"
              >
                Pricing
              </Link>
              <Link
                href="/mcp"
                className="text-xs sm:text-sm text-slate-600 hover:text-slate-900 transition"
              >
                MCP
              </Link>
              <Link
                href="/guides"
                className="text-xs sm:text-sm text-slate-600 hover:text-slate-900 transition"
              >
                Guides
              </Link>
              <Link
                href="/compare"
                className="text-xs sm:text-sm text-slate-600 hover:text-slate-900 transition"
              >
                Compare
              </Link>
              <Link
                href="/faq"
                className="text-xs sm:text-sm text-slate-600 hover:text-slate-900 transition"
              >
                FAQ
              </Link>
              <Link
                href="/privacy-policy"
                className="text-xs sm:text-sm text-slate-600 hover:text-slate-900 transition"
              >
                Privacy Policy
              </Link>
              <Link
                href="/terms"
                className="text-xs sm:text-sm text-slate-600 hover:text-slate-900 transition"
              >
                Terms of Service
              </Link>
              <a
                href="mailto:support@openingsignal.com"
                className="text-xs sm:text-sm text-slate-600 hover:text-slate-900 transition"
              >
                Contact
              </a>
            </div>
          </nav>
        </div>

        {/* Copyright */}
        <div className="mt-4 pt-4 sm:mt-8 sm:pt-6 border-t border-slate-100 text-center">
          <p className="text-xs text-slate-600">
            &copy; {currentYear} OpeningSignal, Inc. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}

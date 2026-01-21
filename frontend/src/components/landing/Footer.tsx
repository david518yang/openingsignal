"use client";

import Link from "next/link";

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-slate-200 bg-white py-8 px-4 sm:px-8">
      <div className="max-w-5xl mx-auto">
        <div className="flex flex-col sm:flex-row justify-between items-center gap-6">
          {/* Brand */}
          <div className="flex flex-col items-center sm:items-start gap-2">
            <Link
              href="/"
              className="text-lg font-bold tracking-tight text-slate-900"
            >
              OpeningSignal
            </Link>
            <p className="text-xs text-slate-500">
              Early restaurant leads for sales teams
            </p>
          </div>

          {/* Links */}
          <div className="flex flex-wrap justify-center gap-6 text-sm text-slate-600">
            <Link href="/pricing" className="hover:text-slate-900 transition">
              Pricing
            </Link>
            <Link href="/privacy-policy" className="hover:text-slate-900 transition">
              Privacy Policy
            </Link>
            <a
              href="mailto:support@openingsignal.com"
              className="hover:text-slate-900 transition"
            >
              Contact
            </a>
          </div>
        </div>

        {/* Copyright */}
        <div className="mt-6 pt-6 border-t border-slate-100 text-center">
          <p className="text-xs text-slate-400">
            &copy; {currentYear} OpeningSignal. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}

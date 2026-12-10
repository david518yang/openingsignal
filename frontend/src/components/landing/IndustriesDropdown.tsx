"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ChevronDown } from "lucide-react";
import { INDUSTRY_NAV_ITEMS, industryIcon, industryPath } from "@/lib/industries-nav";

interface IndustriesDropdownProps {
  /** "popover" for the desktop nav, "inline" for the mobile sheet. */
  variant?: "popover" | "inline";
  onNavigate?: () => void;
}

export default function IndustriesDropdown({
  variant = "popover",
  onNavigate,
}: IndustriesDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inline = variant === "inline";

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  const open = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    setIsOpen(true);
  };

  const close = () => {
    timeoutRef.current = setTimeout(() => setIsOpen(false), 150);
  };

  const navigate = () => {
    setIsOpen(false);
    onNavigate?.();
  };

  return (
    <div
      className={inline ? "" : "relative"}
      onMouseEnter={inline ? undefined : open}
      onMouseLeave={inline ? undefined : close}
    >
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex items-center gap-1 whitespace-nowrap text-sm font-medium text-slate-600 transition-colors duration-200 hover:text-slate-900"
        aria-expanded={isOpen}
        aria-haspopup="true"
        aria-label="Toggle industries menu"
      >
        Industries
        <ChevronDown
          size={14}
          className={`transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
        />
      </button>

      {isOpen && (
        <div
          role="menu"
          className={
            inline
              ? "mt-3"
              : "absolute left-1/2 top-full z-50 w-[30rem] -translate-x-1/2 pt-3"
          }
        >
          <div
            className={
              inline
                ? ""
                : "rounded-2xl border border-slate-200 bg-white p-2 shadow-[0_18px_50px_rgba(15,23,42,0.12)]"
            }
          >
            {/* Two columns, icon left of the label. */}
            <div className="grid grid-cols-2 gap-0.5">
              {INDUSTRY_NAV_ITEMS.map((industry) => (
                <Link
                  key={industry.slug}
                  href={industryPath(industry.slug)}
                  role="menuitem"
                  onClick={navigate}
                  className="group flex items-center gap-3 rounded-xl px-2.5 py-2 transition-colors hover:bg-slate-50"
                >
                  <Image
                    src={industryIcon(industry.slug)}
                    alt=""
                    width={36}
                    height={36}
                    className="h-9 w-9 shrink-0 transition-transform duration-200 ease-out group-hover:scale-105"
                  />
                  <span
                    className={`text-sm font-medium text-slate-700 group-hover:text-slate-900 ${inline ? "leading-tight" : "whitespace-nowrap"}`}
                  >
                    {industry.label}
                  </span>
                </Link>
              ))}
            </div>

            <div className={inline ? "mt-2 px-2" : "mt-1 border-t border-slate-100 px-2.5 pb-1 pt-2.5"}>
              <Link
                href="/industry"
                role="menuitem"
                onClick={navigate}
                className="inline-flex items-center gap-1 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900"
              >
                Compare all industries
                <ArrowRight size={14} aria-hidden />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

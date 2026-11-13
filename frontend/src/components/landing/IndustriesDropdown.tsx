"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ChevronDown } from "lucide-react";
import { INDUSTRIES, industryIcon, industryPath } from "@/lib/industries";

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
              : "absolute left-1/2 top-full z-50 w-[38rem] -translate-x-1/2 pt-3"
          }
        >
          <div
            className={
              inline
                ? ""
                : "rounded-2xl border border-slate-200 bg-white p-3 shadow-[0_18px_50px_rgba(15,23,42,0.12)]"
            }
          >
            {/* Desktop: 4 over 3, centered. Mobile sheet: 2 columns. */}
            <div className={inline ? "grid grid-cols-2 gap-1" : "flex flex-wrap justify-center"}>
              {INDUSTRIES.map((industry) => (
                <Link
                  key={industry.slug}
                  href={industryPath(industry.slug)}
                  role="menuitem"
                  onClick={navigate}
                  className={
                    inline
                      ? "flex items-center gap-2.5 rounded-xl p-2 text-sm text-slate-700 transition-colors hover:bg-slate-50"
                      : "group flex w-1/4 flex-col items-center rounded-xl px-2 pb-3 pt-3.5 text-center transition-colors hover:bg-slate-50"
                  }
                >
                  <Image
                    src={industryIcon(industry.slug)}
                    alt=""
                    width={inline ? 36 : 64}
                    height={inline ? 36 : 64}
                    className={
                      inline
                        ? "h-9 w-9 shrink-0"
                        : "h-16 w-16 transition-transform duration-200 ease-out group-hover:-translate-y-0.5"
                    }
                  />
                  <span
                    className={
                      inline
                        ? "leading-tight"
                        : "mt-2 flex min-h-[2.5rem] items-start text-[13px] font-medium leading-5 text-slate-700 group-hover:text-slate-900"
                    }
                  >
                    {industry.label}
                  </span>
                </Link>
              ))}
            </div>

            <div className={inline ? "mt-2 px-2" : "mt-2 border-t border-slate-100 px-2 pt-3 text-center"}>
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

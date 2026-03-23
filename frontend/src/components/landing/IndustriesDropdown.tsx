"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";

const industries = [
  { label: "Food Distribution", route: "/industry/food-distributors" },
  { label: "Alcohol Distribution", route: "/industry/alcohol-distribution" },
  { label: "Equipment & Supplies", route: "/industry/equipment" },
  { label: "Point of Sale", route: "/industry/point-of-sale" },
  { label: "Online Ordering & Delivery", route: "/industry/online-ordering" },
  { label: "Payroll", route: "/industry/payroll" },
  { label: "Loyalty", route: "/industry/loyalty" },
];

export default function IndustriesDropdown() {
  const [isOpen, setIsOpen] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleOpen = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    setIsOpen(true);
  };

  const handleClose = () => {
    timeoutRef.current = setTimeout(() => setIsOpen(false), 150);
  };

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative"
      onMouseEnter={handleOpen}
      onMouseLeave={handleClose}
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
          className="absolute left-1/2 top-full z-50 mt-2 w-60 -translate-x-1/2 rounded-xl border border-slate-200 bg-white py-1.5 shadow-lg"
          role="menu"
        >
          {industries.map((industry) => (
            <Link
              key={industry.route}
              href={industry.route}
              role="menuitem"
              className="flex w-full items-center px-3 py-2 text-sm text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
              onClick={() => setIsOpen(false)}
            >
              {industry.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

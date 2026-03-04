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
  const [isMobile, setIsMobile] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => {
      window.removeEventListener("resize", checkMobile);
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  const handleMouseEnter = () => {
    if (isMobile) return;
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    setIsOpen(true);
  };

  const handleMouseLeave = () => {
    if (isMobile) return;
    timeoutRef.current = setTimeout(() => {
      setIsOpen(false);
    }, 150);
  };

  const handleClick = () => {
    if (isMobile) {
      setIsOpen(!isOpen);
    }
  };

  // Close dropdown when clicking outside on mobile
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        isMobile &&
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isMobile]);

  return (
    <div
      ref={dropdownRef}
      className="relative"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <button
        onClick={handleClick}
        className="flex items-center gap-1 text-sm font-medium text-slate-600 transition-colors duration-200 hover:text-slate-900 whitespace-nowrap"
        aria-expanded={isOpen}
        aria-label="Toggle industries menu"
      >
        Industries
        <ChevronDown
          size={14}
          className={`transition-transform duration-200 ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      {isOpen && (
        <div
          className={`${
            isMobile
              ? "relative mt-2 w-full"
              : "absolute top-full left-0 mt-2 w-56"
          } rounded-xl bg-white shadow-lg border border-slate-200 py-2 z-50`}
        >
          {industries.map((industry) => (
            <Link
              key={industry.route}
              href={industry.route}
              className="block px-4 py-2.5 text-sm text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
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

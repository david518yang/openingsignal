"use client";

import Link from "next/link";
import { ChevronDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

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
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex items-center gap-1 whitespace-nowrap text-sm font-medium text-slate-600 transition-colors duration-200 hover:text-slate-900"
          aria-label="Toggle industries menu"
        >
          Industries
          <ChevronDown size={14} className="transition-transform duration-200" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-60">
        {industries.map((industry) => (
          <Link
            key={industry.route}
            href={industry.route}
            className="flex w-full items-center rounded-lg px-2.5 py-2 text-sm transition-colors hover:bg-accent hover:text-accent-foreground"
          >
            {industry.label}
          </Link>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

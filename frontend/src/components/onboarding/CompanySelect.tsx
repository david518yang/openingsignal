"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Building2, Check } from "lucide-react";
import { Input } from "@/components/ui/input";
import CompanyLogo from "./CompanyLogo";
import {
  findCompanyByName,
  matchCompanies,
  type Company,
} from "@/lib/company-catalog";

/**
 * Interactive company picker for the onboarding survey.
 *
 * - Free-text input: whatever the user types is the saved company name.
 * - As they type, keyword/regex matches surface as logo rows below the field.
 * - Picking a row fills the name and shows a brand preview (logo left, name
 *   centered on a matched-height card).
 * - No text or no matches => no dropdown (graceful empty state).
 */
export default function CompanySelect({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (name: string) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  const matches = useMemo(() => matchCompanies(value), [value]);

  // A preview shows whenever the current text exactly names a catalog company.
  const selected: Company | undefined = useMemo(
    () => findCompanyByName(value),
    [value],
  );

  const showDropdown = open && matches.length > 0 && !selected;

  useEffect(() => setActive(0), [value]);

  // Close the dropdown on outside click.
  useEffect(() => {
    if (!showDropdown) return;

    const onClick = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false);
    };

    document.addEventListener("mousedown", onClick);

    return () => document.removeEventListener("mousedown", onClick);
  }, [showDropdown]);

  const pick = (company: Company) => {
    onChange(company.name);
    setOpen(false);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showDropdown) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, matches.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      pick(matches[active]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  return (
    <div className="grid gap-3">
      <div ref={containerRef} className="relative">
        <Building2 className="pointer-events-none absolute left-4 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[#8a9188]" />
        <Input
          id="company-name"
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder="Start typing — e.g. Toast, Sysco, DoorDash"
          className="h-12 rounded-[0.9rem] border-[#d8d0c3] bg-white pl-11 text-base"
          disabled={disabled}
          autoComplete="off"
          role="combobox"
          aria-expanded={showDropdown}
          aria-autocomplete="list"
          required
        />

        {showDropdown ? (
          <ul
            className="absolute left-0 right-0 top-[calc(100%+0.4rem)] z-20 max-h-[19rem] origin-top animate-in overflow-auto rounded-[0.95rem] border border-[#ded7ca] bg-white p-1.5 shadow-[0_18px_44px_rgba(36,42,38,0.16)] fade-in-0 slide-in-from-top-2 zoom-in-95 duration-200 ease-out"
            role="listbox"
          >
            {matches.map((company, i) => (
              <li key={company.id} role="option" aria-selected={i === active}>
                <button
                  type="button"
                  onMouseEnter={() => setActive(i)}
                  onClick={() => pick(company)}
                  className={[
                    "group flex w-full items-center gap-3 rounded-[0.75rem] px-2.5 py-2 text-left transition-colors duration-150",
                    i === active ? "bg-[#e8f8f1]" : "hover:bg-[#f6f1e9]",
                  ].join(" ")}
                >
                  <span className="transition-transform duration-150 group-hover:scale-105">
                    <CompanyLogo company={company} size={36} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-[#17211c]">
                      {company.name}
                    </span>
                    <span className="block truncate text-xs text-[#7b7469]">
                      {company.category}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      {selected ? (
        <div className="flex animate-in items-center gap-4 rounded-[0.95rem] border border-[#10B981] bg-[#e8f8f1] p-3 fade-in-0 zoom-in-95 duration-200 ease-out">
          <CompanyLogo company={selected} size={52} className="border border-[#d6efe2]" />
          <div className="flex min-h-[52px] min-w-0 flex-1 flex-col justify-center text-center">
            <span className="truncate text-[1.05rem] font-semibold leading-tight text-[#116548]">
              {selected.name}
            </span>
            <span className="truncate text-xs font-medium text-[#3f8c6f]">
              {selected.category}
            </span>
          </div>
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#10B981] text-white">
            <Check className="h-4 w-4" />
          </span>
        </div>
      ) : value.trim().length > 1 ? (
        <p className="text-sm text-[#60675c]">
          We&apos;ll save{" "}
          <span className="font-semibold text-[#17211c]">{value.trim()}</span> as your
          company.
        </p>
      ) : null}
    </div>
  );
}

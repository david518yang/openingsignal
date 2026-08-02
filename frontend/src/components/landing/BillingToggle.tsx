"use client";

interface BillingToggleProps {
  isAnnual: boolean;
  onChange: (isAnnual: boolean) => void;
}

export default function BillingToggle({ isAnnual, onChange }: BillingToggleProps) {
  return (
    <div className="flex items-center justify-center">
      <div className="relative">
        <div
          role="tablist"
          aria-label="Billing cadence"
          className="relative grid min-w-[178px] md:min-w-[220px] grid-cols-2 items-center rounded-full border border-slate-300 bg-slate-100 p-0.5 shadow-inner"
        >
          <span
            aria-hidden="true"
            className={`absolute inset-y-0.5 left-0.5 w-[calc(50%-0.125rem)] rounded-full bg-white shadow-sm transition-transform duration-300 ease-out ${
              isAnnual ? "translate-x-full" : "translate-x-0"
            }`}
          />
          <button
            type="button"
            role="tab"
            aria-selected={!isAnnual}
            onClick={() => onChange(false)}
            className={`relative z-10 flex min-h-9 w-full items-center justify-center gap-2 whitespace-nowrap rounded-full px-3 py-2 text-xs font-semibold transition-colors ${
              !isAnnual ? "text-slate-900" : "text-slate-500 hover:text-slate-700"
            }`}
          >
            Monthly
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={isAnnual}
            onClick={() => onChange(true)}
            className={`relative z-10 flex min-h-9 w-full items-center justify-center gap-1 whitespace-nowrap rounded-full px-3 py-2 text-xs font-semibold transition-colors ${
              isAnnual ? "text-slate-900" : "text-slate-500 hover:text-slate-700"
            }`}
          >
            Annual
            <span className="rounded-full bg-emerald-100 px-1.5 py-px text-[9px] font-semibold text-emerald-700 leading-tight">
              Save 20%
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

"use client";

interface BillingToggleProps {
  isAnnual: boolean;
  onChange: (isAnnual: boolean) => void;
}

export default function BillingToggle({ isAnnual, onChange }: BillingToggleProps) {
  return (
    <div className="flex items-center justify-center">
      <div
        role="tablist"
        aria-label="Billing cadence"
        className="relative grid min-w-[260px] grid-cols-2 items-center rounded-full bg-slate-100 p-1 shadow-inner"
      >
        <span
          aria-hidden="true"
          className={`absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-full bg-white shadow-sm transition-transform duration-300 ease-out ${
            isAnnual ? "translate-x-full" : "translate-x-0"
          }`}
        />
        <button
          type="button"
          role="tab"
          aria-selected={!isAnnual}
          onClick={() => onChange(false)}
          className={`relative z-10 flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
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
          className={`relative z-10 flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
            isAnnual ? "text-slate-900" : "text-slate-500 hover:text-slate-700"
          }`}
        >
          Yearly
        </button>
      </div>
    </div>
  );
}

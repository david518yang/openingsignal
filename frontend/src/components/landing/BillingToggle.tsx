"use client";

interface BillingToggleProps {
  isAnnual: boolean;
  onChange: (isAnnual: boolean) => void;
}

export default function BillingToggle({ isAnnual, onChange }: BillingToggleProps) {
  return (
    <div className="relative flex items-center justify-center">
      {/* Toggle centered in the middle */}
      <div className="flex items-center gap-3">
        <span
          className={`text-sm font-medium transition-colors ${
            !isAnnual ? "text-slate-900" : "text-slate-500"
          }`}
        >
          Monthly
        </span>
        <button
          onClick={() => onChange(!isAnnual)}
          className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors ${
            isAnnual ? "bg-emerald-500" : "bg-slate-300"
          }`}
        >
          <span
            className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
              isAnnual ? "translate-x-6" : "translate-x-1"
            }`}
          />
        </button>
        <span
          className={`text-sm font-medium transition-colors ${
            isAnnual ? "text-slate-900" : "text-slate-500"
          }`}
        >
          Annual
        </span>
      </div>
      {/* Badge positioned absolutely so it doesn't affect centering */}
      <span
        className={`absolute left-1/2 ml-[100px] text-[11px] font-medium text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded-full transition-opacity ${
          isAnnual ? "opacity-100" : "opacity-0"
        }`}
      >
        Save 20%
      </span>
    </div>
  );
}

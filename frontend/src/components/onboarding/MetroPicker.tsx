"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, ChevronDown, Loader2, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { keptZips, searchMetros, toggleMetroSelection } from "@/lib/metro-selection";
import { METRO_PLAN_LIMITS, PLAN_LABELS, type MetroPlanTier } from "@/lib/plan-limits";

type MetrosModule = typeof import("@/lib/metros");

export interface MetroPickerValue {
  metroIds: string[];
  zipcodes: string[];
}

/**
 * Territory step for Local, Regional and National: pick metros (one metro =
 * one /coverage area), then optionally untick ZIPs inside them. The metro
 * table loads on demand so it stays out of the survey's first-load bundle.
 * The server re-expands and re-checks the metros on submit.
 */
export default function MetroPicker({
  plan,
  initialValue,
  disabled,
  onChange,
}: {
  plan: MetroPlanTier;
  /**
   * Where the picker starts: the last pick when the user steps back, or the
   * profile's ZIPs (metroIds empty) whose metros then start selected.
   */
  initialValue: MetroPickerValue;
  disabled?: boolean;
  onChange: (value: MetroPickerValue) => void;
}) {
  const limit = METRO_PLAN_LIMITS[plan].metros;
  const [metros, setMetros] = useState<MetrosModule | null>(null);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [unticked, setUnticked] = useState<Set<string>>(() => new Set());
  const [showZips, setShowZips] = useState(false);

  useEffect(() => {
    let cancelled = false;

    void import("@/lib/metros").then((module) => {
      if (cancelled) return;

      setMetros(module);

      if (initialValue.zipcodes.length === 0 && initialValue.metroIds.length === 0) return;

      const start =
        initialValue.metroIds.length > 0
          ? initialValue.metroIds.slice(0, limit)
          : module.metrosForZips(initialValue.zipcodes).metroIds.slice(0, limit);

      const kept = new Set(initialValue.zipcodes);

      setSelected(start);
      setUnticked(new Set(module.zipsForMetros(start).filter((zip) => !kept.has(zip))));
    });

    return () => {
      cancelled = true;
    };
    // Load once; initialValue only seeds the first selection.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const metroZipList = useMemo(
    () => (metros ? metros.zipsForMetros(selected) : []),
    [metros, selected]
  );

  const zipcodes = useMemo(() => keptZips(metroZipList, unticked), [metroZipList, unticked]);

  useEffect(() => {
    onChange({ metroIds: selected, zipcodes });
    // onChange is a state setter wrapper from the page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, zipcodes]);

  const results = useMemo(
    () => (metros ? searchMetros(metros.METROS, query) : []),
    [metros, query]
  );

  if (!metros) {
    return (
      <div className="flex items-center justify-center gap-2 py-10 text-sm text-[#60675c]">
        <Loader2 className="h-4 w-4 animate-spin text-[#10B981]" />
        Loading metros…
      </div>
    );
  }

  const atLimit = selected.length >= limit;

  const toggleZip = (zip: string) => {
    setUnticked((current) => {
      const next = new Set(current);

      if (next.has(zip)) next.delete(zip);
      else next.add(zip);

      return next;
    });
  };

  return (
    <div className="grid gap-3">
      <p className="text-sm text-[#60675c]">
        {Number.isFinite(limit)
          ? `${PLAN_LABELS[plan]} covers ${limit} ${limit === 1 ? "metro" : "metros"}. ${selected.length} of ${limit} picked.`
          : `${PLAN_LABELS[plan]} covers every metro. Pick the ones you sell into.`}
      </p>

      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8a9188]" />
        <Input
          aria-label="Search metros"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search a city, county or state"
          disabled={disabled}
          className="h-12 rounded-[0.9rem] border-[#d8d0c3] bg-white pl-11 text-base shadow-sm"
        />
      </div>

      <ul className="max-h-72 overflow-y-auto rounded-[0.9rem] border border-[#ded7ca] bg-white" aria-label="Metros">
        {results.length === 0 ? (
          <li className="px-4 py-3 text-sm text-[#60675c]">No metro matches “{query}”.</li>
        ) : null}
        {results.map((metro) => {
          const isSelected = selected.includes(metro.id);
          const isBlocked = !isSelected && atLimit;

          return (
            <li key={metro.id} className="border-b border-[#f0ebe2] last:border-b-0">
              <button
                type="button"
                onClick={() => setSelected((current) => toggleMetroSelection(current, metro.id, limit))}
                disabled={disabled || isBlocked}
                aria-pressed={isSelected}
                className={[
                  "flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-sm transition-colors",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#10B981]",
                  isSelected ? "bg-[#e8f8f1] text-[#116548]" : "text-[#38423b] hover:bg-[#fffdf8]",
                  isBlocked ? "cursor-not-allowed opacity-45" : "",
                ].join(" ")}
              >
                <span className="min-w-0">
                  <span className="block font-semibold">{metro.name}</span>
                  <span className="block truncate text-xs text-[#60675c]">
                    {metro.market} · {metro.status} · {metro.zipCount} ZIPs
                  </span>
                </span>
                <span
                  aria-hidden="true"
                  className={[
                    "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border",
                    isSelected
                      ? "border-[#10B981] bg-[#10B981] text-white"
                      : "border-[#d6cdbc] bg-[#fbf8f2] text-transparent",
                  ].join(" ")}
                >
                  <Check className="h-3.5 w-3.5" />
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {selected.length > 0 ? (
        <div className="rounded-[0.9rem] border border-[#ded7ca] bg-[#fbf8f2] px-4 py-3">
          <button
            type="button"
            onClick={() => setShowZips((value) => !value)}
            aria-expanded={showZips}
            className="flex w-full items-center justify-between text-sm font-semibold text-[#17211c]"
          >
            {zipcodes.length} ZIPs selected
            <ChevronDown className={`h-4 w-4 transition-transform ${showZips ? "rotate-180" : ""}`} />
          </button>
          {showZips ? (
            <div className="mt-3 grid max-h-64 gap-3 overflow-y-auto">
              {selected.map((id) => (
                <fieldset key={id}>
                  <legend className="mb-1 text-xs font-semibold text-[#60675c]">
                    {metros.METROS.find((metro) => metro.id === id)?.name ?? id}
                  </legend>
                  <div className="grid grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))] gap-1">
                    {metros.metroZips(id).map((zip) => (
                      <label key={zip} className="flex items-center gap-1 text-xs tabular-nums text-[#38423b]">
                        <input
                          type="checkbox"
                          checked={!unticked.has(zip)}
                          onChange={() => toggleZip(zip)}
                          disabled={disabled}
                          className="h-3.5 w-3.5 accent-[#10B981]"
                        />
                        {zip}
                      </label>
                    ))}
                  </div>
                </fieldset>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

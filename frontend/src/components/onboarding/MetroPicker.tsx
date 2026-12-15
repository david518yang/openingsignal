"use client";

import { useEffect, useId, useMemo, useState, type KeyboardEvent } from "react";
import Image from "next/image";
import { Loader2, Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { mainZipsText, metroMapSrc, metroSuggestions, pickMetro } from "@/lib/metro-highlights";
import { keptZips } from "@/lib/metro-selection";
import { METRO_PLAN_LIMITS, type MetroPlanTier } from "@/lib/plan-limits";

type MetrosModule = typeof import("@/lib/metros");


export interface MetroPickerValue {
  metroIds: string[];
  zipcodes: string[];
}

/**
 * Territory step for Local and Regional: search metros (one metro = one
 * /coverage area), each shown with a small street map and its main ZIPs,
 * then optionally untick ZIPs inside them. The list opens on focus with the
 * densest metros and narrows as the user types. The metro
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
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const listId = useId();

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

  const suggestions = useMemo(
    () => (metros ? metroSuggestions(metros.METROS, query, selected) : []),
    [metros, query, selected]
  );

  useEffect(() => {
    setActiveIndex(query.trim().length > 0 ? 0 : -1);
  }, [query]);

  // Warm the cache for the larger map of each listed metro, so a picked tile
  // shows its map at once.
  useEffect(() => {
    if (!open) return;

    for (const metro of suggestions) {
      const image = new window.Image();

      image.src = metroMapSrc(metro.id, "lg");
    }
  }, [open, suggestions]);

  if (!metros) {
    return (
      <div className="flex items-center justify-center gap-2 py-10 text-sm text-[#60675c]">
        <Loader2 className="h-4 w-4 animate-spin text-[#10B981]" />
        Loading metros…
      </div>
    );
  }

  const atLimit = limit > 1 && selected.length >= limit;

  const nameOf = (id: string) => metros.METROS.find((metro) => metro.id === id)?.name ?? id;

  // The list stays open: the picked metro leaves it and appears above.
  // Only the last pick a plan allows closes it.
  const choose = (id: string) => {
    const next = pickMetro(selected, id, limit);

    setSelected(next);

    if (limit > 1 && next.length >= limit) {
      setOpen(false);
      setQuery("");
    }
  };

  const remove = (id: string) => {
    setSelected((current) => current.filter((value) => value !== id));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      setOpen(false);

      return;
    }

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);

      const step = event.key === "ArrowDown" ? 1 : -1;

      setActiveIndex((index) => Math.min(Math.max(index + step, 0), Math.max(suggestions.length - 1, 0)));

      return;
    }

    const active = suggestions[activeIndex];

    if (event.key === "Enter" && open && active) {
      event.preventDefault();

      choose(active.id);
    }
  };

  return (
    <div className="mx-auto grid w-full max-w-[21rem] grid-cols-[minmax(0,1fr)] gap-3">
      {selected.length === 1 ? (
        <div className="flex items-center gap-3 rounded-[0.9rem] border border-[#ded7ca] bg-white p-1.5 pr-2 animate-in fade-in duration-150">
          <Image
            src={metroMapSrc(selected[0], "lg")}
            alt=""
            width={120}
            height={72}
            unoptimized
            className="h-[72px] w-[120px] shrink-0 rounded-[0.6rem] object-cover"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold text-[#17211c]">{nameOf(selected[0])}</p>
            <p className="truncate text-xs tabular-nums leading-5 text-[#60675c]">
              {mainZipsText(selected[0], metros.metroZips(selected[0]).length)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => remove(selected[0])}
            disabled={disabled}
            aria-label={`Remove ${nameOf(selected[0])}`}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#8a9188] hover:bg-[#f3eee5] hover:text-[#38423b]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      {selected.length > 1 ? (
        // Full window width, not the picker's column: one row of tiles on a
        // wide window; small windows drop the maps and wrap the tiles.
        <ul
          className="relative left-1/2 flex w-screen -translate-x-1/2 flex-wrap justify-center gap-2 px-4"
          aria-label="Picked metros"
        >
          {selected.map((id) => (
            <li
              key={id}
              className="relative min-w-0 basis-[7.5rem] rounded-[0.7rem] animate-in fade-in zoom-in-95 duration-150 sm:basis-40 border border-[#ded7ca] bg-white p-1 pr-5 sm:pr-1"
              title={nameOf(id)}
            >
              <div className="hidden sm:block">
                <Image
                  src={metroMapSrc(id, "lg")}
                  alt=""
                  width={120}
                  height={72}
                  unoptimized
                  className="aspect-[5/3] w-full rounded-[0.45rem] object-cover"
                />
              </div>
              <button
                type="button"
                onClick={() => remove(id)}
                disabled={disabled}
                aria-label={`Remove ${nameOf(id)}`}
                className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full border border-[#ded7ca] bg-white text-[#60675c] hover:text-[#17211c]"
              >
                <X className="h-2.5 w-2.5" strokeWidth={3} />
              </button>
              <p className="truncate px-0.5 text-xs font-semibold text-[#17211c] sm:mt-1">{nameOf(id)}</p>
              <p className="truncate px-0.5 text-[11px] tabular-nums text-[#60675c]">
                {mainZipsText(id, metros.metroZips(id).length)}
              </p>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8a9188]" />
        <Input
          role="combobox"
          aria-label="Search metros"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(!atLimit)}
          onClick={() => setOpen(!atLimit)}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
          placeholder={
            atLimit
              ? `All ${limit} metros picked`
              : limit === 1
                ? "Search for your metro"
                : "Search a city, county or state"
          }
          disabled={disabled || atLimit}
          className="h-12 !rounded-[0.9rem] border-[#d8d0c3] bg-white pl-11 text-base shadow-sm"
        />

        {open ? (
          <ul
            id={listId}
            role="listbox"
            aria-label="Metros"
            className="absolute inset-x-0 top-[calc(100%+0.35rem)] z-20 grid max-h-[21rem] gap-0.5 overflow-y-auto rounded-[0.9rem] border border-[#ded7ca] bg-white p-1.5 shadow-[0_18px_40px_rgba(36,42,38,0.14)]"
          >
            {suggestions.length === 0 ? (
              <li className="px-2.5 py-2 text-sm text-[#60675c]">No metro matches “{query}”.</li>
            ) : null}
            {suggestions.map((metro, index) => {
              return (
                <li key={metro.id} role="option" aria-selected={false}>
                  <button
                    type="button"
                    tabIndex={-1}
                    // Keep focus in the input so blur does not close the list first.
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => choose(metro.id)}
                    disabled={disabled}
                    className={[
                      "flex w-full items-center gap-3 rounded-[0.6rem] p-1.5 text-left transition-colors",
                      index === activeIndex ? "bg-[#f6f1e9]" : "",
                    ].join(" ")}
                  >
                    <Image
                      src={metroMapSrc(metro.id, "sm")}
                      alt=""
                      width={96}
                      height={56}
                      unoptimized
                      className="h-14 w-24 shrink-0 rounded-[0.45rem] object-cover"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-[#17211c]">{metro.name}</span>
                      <span className="block truncate text-xs tabular-nums text-[#60675c]">
                        {mainZipsText(metro.id, metro.zipCount)}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>

    </div>
  );
}

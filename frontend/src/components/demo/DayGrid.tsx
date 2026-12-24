"use client";

import { cn } from "@/lib/utils";
import { bookingWeekdays, dayFromKey, dayKey } from "@/lib/demo-booking/schedule";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];

const monthName = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "short" });

const fullDay = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  weekday: "long",
  month: "long",
  day: "numeric",
});

interface DayGridProps {
  now: Date;
  timeZone: string;
  /** Date keys with at least one open time. Null while loading. */
  openDays: ReadonlySet<string> | null;
  selected: string | null;
  onSelect: (day: string) => void;
}

/** Four working weeks, one card per day. Days with no open times lose their card. */
export default function DayGrid({ now, timeZone, openDays, selected, onSelect }: DayGridProps) {
  const today = dayKey(now, timeZone);

  return (
    <div aria-busy={openDays === null} className="px-4">
      <div className="grid grid-cols-5 gap-1.5 pb-2 text-center text-xs font-medium text-[#6b7268]" aria-hidden>
        {WEEKDAYS.map((weekday) => (
          <span key={weekday}>{weekday}</span>
        ))}
      </div>
      <div className="grid grid-cols-5 gap-1.5">
        {bookingWeekdays(now, timeZone).map((day, index) => {
          const date = dayFromKey(day);
          const dayOfMonth = date.getUTCDate();
          const isOpen = openDays?.has(day) ?? false;
          const isSelected = day === selected;
          const startsMonth = index === 0 || (dayOfMonth <= 3 && (index % 5 === 0 || dayOfMonth === 1));

          return (
            <button
              key={day}
              type="button"
              disabled={!isOpen}
              aria-pressed={isSelected}
              aria-current={day === today ? "date" : undefined}
              aria-label={`${fullDay.format(date)}${isOpen || !openDays ? "" : ", no open times"}`}
              onClick={() => onSelect(day)}
              className={cn(
                "relative flex h-[3.75rem] items-center justify-center rounded-xl border text-[2rem] leading-none tracking-[-0.04em] tabular-nums transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857] focus-visible:ring-offset-2 focus-visible:ring-offset-[#fffdf8] sm:h-[4.25rem] sm:text-[2.375rem]",
                isOpen
                  ? "border-[#ded7ca] bg-white font-semibold text-[#17211c] hover:border-[#047857] hover:text-[#065f46]"
                  : "border-transparent font-normal text-[#c4bcac]",
                isSelected && "border-[#047857] bg-[#047857] text-[#fffdf8] hover:text-[#fffdf8]",
              )}
            >
              {startsMonth ? (
                <span
                  className={cn(
                    "absolute left-2 top-1.5 text-[11px] font-medium leading-none tracking-normal",
                    isSelected ? "text-[#fffdf8]" : "text-[#6b7268]",
                  )}
                >
                  {monthName.format(date)}
                </span>
              ) : null}
              <span className={startsMonth ? "translate-y-1" : undefined}>{dayOfMonth}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

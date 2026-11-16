"use client";

import { cn } from "@/lib/utils";
import {
  toggleCategoryValue,
  type CategoryOption,
} from "@/lib/lead-category-filters";

function splitIntoRows(options: CategoryOption[]): [CategoryOption[], CategoryOption[]] {
  const top: CategoryOption[] = [];
  const bottom: CategoryOption[] = [];
  options.forEach((option, index) => {
    (index % 2 === 0 ? top : bottom).push(option);
  });
  return [top, bottom];
}

function CategoryPill({
  option,
  active,
  onClick,
  size = "menu",
  className,
}: {
  option: CategoryOption;
  active: boolean;
  onClick: () => void;
  size?: "menu" | "picker";
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      title={option.hint}
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1 rounded-full border font-medium leading-none whitespace-nowrap transition-colors",
        size === "picker"
          ? "min-h-9 px-2.5 py-2 text-xs"
          : "w-max shrink-0 py-1 pl-1.5 pr-2 text-[11px]",
        active
          ? "border-primary/30 bg-primary/10 text-primary"
          : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
        className,
      )}
    >
      <span aria-hidden="true" className="text-[13px] leading-none">
        {option.emoji}
      </span>
      <span>{option.label}</span>
    </button>
  );
}

export function CategoryPillRow({
  title,
  options,
  selected,
  onChange,
  layout = "menu",
  singleRow = false,
}: {
  title: string;
  options: CategoryOption[];
  selected: string[];
  onChange: (next: string[]) => void;
  layout?: "menu" | "rail" | "picker";
  singleRow?: boolean;
}) {
  if (layout === "picker") {
    return (
      <div className="space-y-2">
        <div className="flex items-baseline gap-2">
          <h3 className="text-sm font-semibold text-foreground">{title}</h3>
          {selected.length > 0 ? (
            <span className="text-[11px] font-medium text-primary">
              {selected.length} selected
            </span>
          ) : null}
        </div>
        <div
          className={cn(
            "flex gap-1.5",
            singleRow
              ? "-mx-0.5 overflow-x-auto px-0.5 pb-0.5 [scrollbar-width:none]"
              : "flex-wrap",
          )}
          role="group"
          aria-label={title}
        >
          {options.map((option) => (
            <CategoryPill
              key={option.value}
              option={option}
              size="picker"
              className={singleRow ? "shrink-0" : undefined}
              active={selected.includes(option.value)}
              onClick={() => onChange(toggleCategoryValue(selected, option.value))}
            />
          ))}
        </div>
      </div>
    );
  }

  const rows = layout === "rail" || singleRow ? [options] : splitIntoRows(options);

  return (
    <div className={layout === "rail" ? "space-y-1" : "space-y-1.5"}>
      <div className="flex items-baseline gap-2">
        <h3
          className={
            layout === "rail"
              ? "text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
              : "text-sm font-semibold text-foreground"
          }
        >
          {title}
        </h3>
        {selected.length > 0 ? (
          <span className="text-[11px] font-medium text-primary">
            {selected.length} selected
          </span>
        ) : null}
      </div>
      <div
        className="overflow-x-auto overflow-y-hidden pb-0.5 [scrollbar-width:thin]"
        role="group"
        aria-label={title}
      >
        <div className="flex w-max flex-col gap-1.5">
          {rows.map((row, rowIndex) => (
            <div key={rowIndex} className="flex gap-1.5">
              {row.map((option) => (
                <CategoryPill
                  key={option.value}
                  option={option}
                  active={selected.includes(option.value)}
                  onClick={() => onChange(toggleCategoryValue(selected, option.value))}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

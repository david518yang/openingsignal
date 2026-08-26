"use client";

import { FilterChip } from "@/components/shared/FilterChip";
import {
  toggleCategoryValue,
  type CategoryOption,
} from "@/lib/lead-category-filters";

export function CategoryPillRow({
  title,
  options,
  selected,
  onChange,
}: {
  title: string;
  options: CategoryOption[];
  selected: string[];
  onChange: (next: string[]) => void;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline gap-2">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        <span className="text-[11px] text-muted-foreground">any of these</span>
        {selected.length > 0 ? (
          <span className="text-[11px] font-medium text-primary">
            {selected.length} selected
          </span>
        ) : null}
      </div>
      <div
        className="grid auto-cols-max grid-flow-col grid-rows-2 gap-1.5 overflow-x-auto overflow-y-hidden pb-0.5 [scrollbar-width:thin]"
        role="group"
        aria-label={`${title}, any selected`}
      >
        {options.map((option) => (
          <FilterChip
            key={option.value}
            label={option.label}
            active={selected.includes(option.value)}
            onClick={() => onChange(toggleCategoryValue(selected, option.value))}
          />
        ))}
      </div>
    </div>
  );
}

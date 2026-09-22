"use client";

import { Checkbox } from "@/components/ui/checkbox";

export function RetailLeadToggle({ checked, onCheckedChange }: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <Checkbox className="mt-0.5" checked={checked} onCheckedChange={(value) => onCheckedChange(value === true)} />
      <div>
        <span className="text-sm font-semibold text-foreground">Show retail leads</span>
        <p className="mt-0.5 text-xs text-muted-foreground">Include retail leads in your selected ZIP codes</p>
      </div>
    </label>
  );
}

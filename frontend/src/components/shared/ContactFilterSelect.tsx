"use client";

import { CONTACT_FILTERS, type ContactFilter, type contactQuality } from "@/lib/contact-quality";

type Props = {
  value: ContactFilter | "";
  summaries: ReturnType<typeof contactQuality>[];
  onChange: (value: ContactFilter | "") => void;
};

/** Counts exclude the current contact choice but include the other active filters. */
export function ContactFilterSelect({ value, summaries, onChange }: Props) {
  const hint = CONTACT_FILTERS.find(filter => filter.key === value)?.hint;
  return (
    <label className="inline-flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
      <span>Contacts</span>
      <select
        aria-label="Contact filter"
        value={value}
        title={hint || "Choose contact information to filter by"}
        onChange={event => onChange(event.target.value as ContactFilter | "")}
        className="max-w-[250px] rounded-full border border-border bg-background px-2.5 py-1.5 text-[11px]"
      >
        <option value="">All leads</option>
        {CONTACT_FILTERS.map(filter => (
          <option key={filter.key} value={filter.key}>
            {filter.label} ({summaries.filter(summary => summary[filter.key]).length})
          </option>
        ))}
      </select>
      <span className="text-[10px]">Loaded leads</span>
      {hint && <span className="w-full text-[10px]">{hint}</span>}
    </label>
  );
}

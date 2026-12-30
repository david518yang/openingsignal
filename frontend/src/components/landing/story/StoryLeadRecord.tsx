import { cn } from "@/lib/utils";
import {
  Camera,
  Check,
  FileText,
  Hammer,
  Phone,
  Utensils,
  Wine,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

type RecordChip = {
  Icon: LucideIcon;
  label: string;
  /** First story step that has this record. */
  from: number;
};

const RECORDS: RecordChip[] = [
  { Icon: FileText, label: "LLC filing", from: 0 },
  { Icon: Hammer, label: "Permit", from: 1 },
  { Icon: Utensils, label: "Plan check", from: 2 },
  { Icon: Wine, label: "Liquor license", from: 2 },
  { Icon: Phone, label: "Owner phone", from: 3 },
  { Icon: Camera, label: "Instagram", from: 4 },
];

const LAST_STEP = 5;

function valueAt(values: Array<[from: number, value: string]>, stage: number) {
  let current = "";

  for (const [from, value] of values) {
    if (stage >= from) current = value;
  }

  return current;
}

function Field({ label, value, known }: { label: string; value: string; known: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-medium text-[#6b6f65]">{label}</dt>
      <dd
        className={cn(
          "truncate text-[13px] font-semibold transition-colors duration-500 motion-reduce:transition-none",
          known ? "text-[#17211c]" : "text-[#8a867c]",
        )}
      >
        {value}
      </dd>
    </div>
  );
}

/** The OpeningSignal record for the storefront above it, filling in as records arrive. */
export default function StoryLeadRecord({ stage }: { stage: number }) {
  const name = stage >= 1 ? "Kozo" : "Kozo Hospitality LLC";
  const address = valueAt([[0, "Address not filed yet"], [1, "11800 Santa Monica Blvd, Los Angeles"]], stage);
  const concept = valueAt([[0, "Not known yet"], [1, "Restaurant build-out"], [2, "Japanese, full bar"]], stage);
  const owner = valueAt([[0, "Kenji Mori"], [3, "Kenji Mori, (310) 555-0182"]], stage);

  const opening = valueAt(
    [[0, "Too early to say"], [1, "In 3 to 5 months"], [2, "In 2 to 3 months"], [4, "In 3 to 5 weeks"], [5, "Open now"]],
    stage,
  );

  return (
    <div className="bg-[#fffdf8] px-4 py-3 sm:px-5 sm:py-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[15px] font-semibold leading-tight text-[#17211c] sm:text-[17px]">{name}</p>
          <p className="mt-0.5 truncate text-[12px] text-[#5c625a] sm:text-[13px]">{address}</p>
        </div>
        <span
          className={cn(
            "shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold",
            stage === LAST_STEP ? "bg-[#ecebe6] text-[#5c625a]" : "bg-[#e3f6e9] text-[#1f5c3f]",
          )}
        >
          {stage === LAST_STEP ? "Newly open" : "Pre-opening"}
        </span>
      </div>

      <dl className="mt-3 hidden grid-cols-3 gap-4 border-t border-[#ebe4d8] pt-3 sm:grid">
        <Field label="Concept" value={concept} known={stage >= 1} />
        <Field label="Owner" value={owner} known />
        <Field label="Est. opening" value={opening} known={stage >= 1} />
      </dl>

      <ul className="mt-3 grid grid-cols-3 gap-1.5 sm:flex sm:flex-wrap" aria-label="Records merged into this lead">
        {RECORDS.map((record) => {
          const found = stage >= record.from;
          const Icon = found ? Check : record.Icon;

          return (
            <li
              key={record.label}
              className={cn(
                "inline-flex min-w-0 items-center gap-1 whitespace-nowrap rounded-full border px-1.5 py-1 text-[11px] sm:px-2 font-semibold transition-colors duration-500 motion-reduce:transition-none",
                found
                  ? "border-[#b8dfc8] bg-[#e3f6e9] text-[#1f5c3f]"
                  : "border-dashed border-[#d8d0c2] text-[#767163]",
              )}
            >
              <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
              {record.label}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

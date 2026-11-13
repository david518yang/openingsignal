import type { LucideIcon } from "lucide-react";
import {
  Bookmark,
  BookOpen,
  Briefcase,
  Building2,
  CalendarCheck,
  ChefHat,
  Clock,
  CreditCard,
  ExternalLink,
  FileCheck2,
  Flame,
  Globe,
  HardHat,
  Info,
  Landmark,
  Mail,
  MapPin,
  Phone,
  Ruler,
  Sparkles,
  Store,
  Sun,
  UserRound,
  UtensilsCrossed,
  Wine,
} from "lucide-react";
import type { Industry } from "@/lib/industries";

/** Icons for fact chips, keyed by field label. Mirrors the app's analysis chips. */
const FIELD_ICONS: Record<string, LucideIcon> = {
  Service: UtensilsCrossed,
  Format: UtensilsCrossed,
  Concept: Wine,
  Cuisine: ChefHat,
  "Executive chef": ChefHat,
  Kitchen: Flame,
  Seats: Ruler,
  Size: Ruler,
  Bar: Wine,
  "POS listed": CreditCard,
  "Prior tenant": Store,
  Menu: BookOpen,
  Building: Building2,
  Contractor: HardHat,
  Opened: CalendarCheck,
  Hours: Clock,
  Patio: Sun,
  "Draft lines": Wine,
  Entity: Landmark,
  Formed: CalendarCheck,
  Operator: Building2,
  Neighborhood: MapPin,
};

/** Icons for the evidence row, keyed by signal kind. */
const SIGNAL_ICONS: Record<string, LucideIcon> = {
  "Building permit": HardHat,
  "Health plan check": FileCheck2,
  "Liquor license": Wine,
  "Job posts": Briefcase,
  "Website check": Globe,
};

export default function ExampleLeadCard({ industry }: { industry: Industry }) {
  const lead = industry.example;
  const { signal } = lead;
  const opened = lead.opening.startsWith("Opened");
  const SignalIcon = SIGNAL_ICONS[signal.kind] ?? FileCheck2;
  const [street, ...rest] = lead.address.split(", ");

  return (
    <figure className="flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_12px_40px_rgba(15,23,42,0.08)]">
      {/* Panel chrome */}
      <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-4 py-2">
        <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Example lead</span>
        <span className="text-[10px] font-medium text-slate-400">Updated today</span>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        {/* Header */}
        <div>
          <p className="text-base font-semibold leading-tight text-slate-900">{lead.name}</p>
          <p className="mt-1.5 flex items-center gap-1.5 text-xs">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden />
            <span className="font-semibold text-slate-900">{street}</span>
            <span className="text-slate-500">{rest.join(", ")}</span>
          </p>
          <div className="mt-2.5 flex items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                opened
                  ? "border border-emerald-200 bg-emerald-100 text-emerald-700"
                  : "border border-blue-200 bg-blue-50 text-blue-700"
              }`}
            >
              {opened ? <CalendarCheck className="h-3 w-3" aria-hidden /> : <Clock className="h-3 w-3" aria-hidden />}
              {opened ? "Newly open" : "Pre-opening"}
              <span className="font-normal opacity-80">· {lead.opening.replace(/^Opened /, "")}</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600">
                New
              </span>
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-slate-200 text-slate-400">
                <Bookmark className="h-3.5 w-3.5" aria-hidden />
              </span>
            </span>
          </div>
        </div>

        {/* Analysis */}
        <section className="rounded-lg border border-slate-200 bg-white p-3">
          <div className="flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-violet-500" aria-hidden />
            <span className="text-xs font-semibold text-slate-800">Analysis</span>
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-1.5">
            {lead.fields.map(([label, value]) => {
              const Icon = FIELD_ICONS[label] ?? Info;
              return (
                <div
                  key={label}
                  className="flex min-w-0 items-start gap-1.5 rounded-md border border-slate-200 bg-slate-50/60 px-2 py-1.5"
                >
                  <Icon className="mt-0.5 h-3 w-3 shrink-0 text-slate-400" aria-hidden />
                  <span className="min-w-0">
                    <span className="block text-[10px] leading-tight text-slate-400">{label}</span>
                    <span className="block text-[11px] font-medium leading-snug text-slate-700">{value}</span>
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Contact */}
        <section className="rounded-lg border border-slate-200 bg-white px-3 py-2.5">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500">
              <UserRound className="h-3.5 w-3.5" aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block text-xs font-semibold text-slate-900">{lead.owner}</span>
              <span className="block text-[11px] text-slate-500">Owner</span>
            </span>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
            <span className="inline-flex min-w-0 items-center gap-1.5 text-blue-600">
              <Phone className="h-3 w-3 shrink-0 text-slate-400" aria-hidden />
              <span className="truncate tabular-nums">{lead.phone}</span>
            </span>
            <span className="inline-flex min-w-0 items-center gap-1.5 text-blue-600">
              <Mail className="h-3 w-3 shrink-0 text-slate-400" aria-hidden />
              <span className="truncate">{lead.email}</span>
            </span>
          </div>
        </section>

        {/* Evidence */}
        <section className="mt-auto">
          <p className="mb-2 text-xs font-semibold text-slate-800">Evidence</p>
          <div className="grid grid-cols-[1.375rem_minmax(0,1fr)] gap-x-2.5">
            <span className="flex h-[1.375rem] w-[1.375rem] items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200">
              <SignalIcon className="h-3 w-3" aria-hidden />
            </span>
            <div className="min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="inline-flex min-w-0 items-center gap-1 font-semibold text-slate-700">
                  {signal.kind}
                  <span className="truncate font-normal text-slate-400">· {signal.source}</span>
                  <ExternalLink className="h-2.5 w-2.5 shrink-0 text-slate-300" aria-hidden />
                </span>
                <span className="shrink-0 text-slate-400">{signal.date}</span>
              </div>
              <p className="mt-1 text-xs font-medium text-slate-900">{signal.title}</p>
              <dl className="mt-1.5 space-y-0.5">
                {signal.lines.map(([label, value]) => (
                  <div key={label} className="grid grid-cols-[4.5rem_1fr] gap-2 text-[11px]">
                    <dt className="text-slate-400">{label}</dt>
                    <dd className="text-slate-700">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </section>
      </div>
    </figure>
  );
}

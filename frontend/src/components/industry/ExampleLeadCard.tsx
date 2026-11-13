import Image from "next/image";
import type { LucideIcon } from "lucide-react";
import {
  Briefcase,
  Building2,
  CalendarCheck,
  CalendarDays,
  Clock,
  ExternalLink,
  FileCheck2,
  Globe,
  HardHat,
  Info,
  Landmark,
  Mail,
  MapPin,
  Phone,
  Sparkles,
  Store,
  UserRound,
  UtensilsCrossed,
  Wine,
} from "lucide-react";
import type { Industry } from "@/lib/industries";

/** Icons for fact chips, keyed by field label. Mirrors the app's analysis chips. */
const STATUS_TONES: Record<Industry["example"]["signal"]["status"]["tone"], string> = {
  green: "border-emerald-200 bg-emerald-50 text-emerald-700",
  amber: "border-amber-200 bg-amber-50 text-amber-800",
  blue: "border-blue-200 bg-blue-50 text-blue-700",
  red: "border-rose-200 bg-rose-50 text-rose-700",
};

const FIELD_ICONS: Record<string, LucideIcon> = {
  Concept: UtensilsCrossed,
  Service: UtensilsCrossed,
  "Liquor license": Wine,
  "Prior use": Store,
  Facility: FileCheck2,
  Project: Building2,
  Contractor: HardHat,
  Entity: Landmark,
  Formed: CalendarCheck,
  Operator: Building2,
};

/** Icons for the evidence row, keyed by signal kind. */
const SIGNAL_ICONS: Record<string, LucideIcon> = {
  "Building permit": HardHat,
  "Health plan check": FileCheck2,
  "Liquor license": Wine,
  "Job posts": Briefcase,
  "Website check": Globe,
};

/** The original industry photos, restored from the first version of these pages. */
const PHOTO_ALTS: Record<string, string> = {
  "point-of-sale": "Countertop POS terminal taking a tap payment",
  "food-distributors": "Chefs prepping fresh produce in a restaurant kitchen",
  equipment: "Technician installing stainless kitchen equipment",
  "online-ordering": "Phones showing restaurant ordering apps",
  "alcohol-distribution": "Sommelier choosing a bottle from a wine wall",
  payroll: "Restaurant owners reviewing paperwork at the counter",
  loyalty: "Customer paying by phone at a restaurant counter",
};

export default function ExampleLeadCard({ industry }: { industry: Industry }) {
  const lead = industry.example;
  const { signal } = lead;
  const opened = lead.opened === true;
  const SignalIcon = SIGNAL_ICONS[signal.kind] ?? FileCheck2;
  const [street, ...rest] = lead.address.split(", ");

  return (
    <figure className="flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_12px_40px_rgba(15,23,42,0.08)]">
      <div className="relative aspect-[2/1] w-full bg-slate-100 lg:aspect-[10/3]">
        <Image
          src={`/images/industry/${industry.slug}.webp`}
          alt={PHOTO_ALTS[industry.slug] ?? industry.label}
          fill
          priority
          sizes="(min-width: 1024px) 30rem, 100vw"
          className="object-cover"
        />
        <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/45 to-transparent" aria-hidden />
        <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-white/20 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-md">
          <SignalIcon className="h-3 w-3" aria-hidden />
          {signal.kind}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-base font-semibold leading-tight text-slate-900">{lead.name}</p>
            <p className="mt-1.5 flex items-center gap-1.5 text-xs">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden />
              <span className="font-semibold text-slate-900">{street}</span>
              <span className="truncate text-slate-500">{rest.join(", ")}</span>
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                opened
                  ? "border border-emerald-200 bg-emerald-100 text-emerald-700"
                  : "border border-blue-200 bg-blue-50 text-blue-700"
              }`}
            >
              {opened ? <CalendarCheck className="h-3 w-3" aria-hidden /> : <Clock className="h-3 w-3" aria-hidden />}
              {opened ? "Newly open" : "Pre-open"}
            </span>
            <span className="text-[11px] text-slate-500">
              {opened ? "Opened" : "Est. opening"} <span className="font-medium text-slate-700">{lead.opening}</span>
            </span>
          </div>
        </div>

        {/* Analysis */}
        <section className="rounded-lg border border-slate-200 bg-white p-3">
          <div className="flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-violet-500" aria-hidden />
            <span className="text-xs font-semibold text-slate-800">Analysis</span>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {lead.fields.map(([label, value]) => {
              const Icon = FIELD_ICONS[label] ?? Info;
              return (
                <span
                  key={label}
                  className="inline-flex max-w-full items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50/60 px-2 py-1 text-[11px]"
                >
                  <Icon className="h-3 w-3 shrink-0 text-slate-400" aria-hidden />
                  <span className="text-slate-500">{label}</span>
                  <span className="truncate font-medium text-slate-800">{value}</span>
                </span>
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
        <section className="rounded-lg border border-slate-200 bg-white p-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-500">
                <SignalIcon className="h-3.5 w-3.5" aria-hidden />
              </span>
              <span className="min-w-0">
                <span className="flex items-center gap-1 text-xs font-semibold text-slate-800">
                  {signal.kind}
                  <ExternalLink className="h-2.5 w-2.5 shrink-0 text-slate-300" aria-hidden />
                </span>
                <span className="block truncate text-[11px] text-slate-400">{signal.source}</span>
              </span>
            </div>
            <span
              className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${STATUS_TONES[signal.status.tone]}`}
            >
              {signal.status.label}
            </span>
          </div>
          <p className="mt-2.5 text-xs font-medium text-slate-900">{signal.title}</p>
          <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
            <CalendarDays className="h-3 w-3 text-slate-400" aria-hidden />
            {signal.date}
          </p>
          <dl className="mt-2 space-y-0.5 border-t border-slate-100 pt-2">
            {signal.lines.map(([label, value]) => (
              <div key={label} className="grid grid-cols-[4.5rem_1fr] gap-2 text-[11px]">
                <dt className="text-slate-400">{label}</dt>
                <dd className="text-slate-700">{value}</dd>
              </div>
            ))}
          </dl>
          {signal.chips && (
            <div className="mt-2 flex flex-wrap gap-1">
              {signal.chips.map((chip) => (
                <span
                  key={chip}
                  className="rounded-md border border-blue-100 bg-blue-50 px-1.5 py-0.5 text-[10px] font-medium text-blue-700"
                >
                  {chip}
                </span>
              ))}
            </div>
          )}
        </section>
      </div>
    </figure>
  );
}

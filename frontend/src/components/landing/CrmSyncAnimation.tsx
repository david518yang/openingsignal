import { FreshworksLogo } from "@/components/integrations/FreshworksLogo";
import { HubSpotLogo } from "@/components/integrations/HubSpotLogo";
import { SalesforceLogo } from "@/components/integrations/SalesforceLogo";
import { TwentyLogo } from "@/components/integrations/TwentyLogo";
import {
  ArrowUpRight,
  Check,
  Handshake,
  Mail,
  MoveDown,
  MoveRight,
  Phone,
  UserRound,
} from "lucide-react";
import type { LucideIcon, LucideProps } from "lucide-react";
import type { ReactNode } from "react";

type CrmLogoItem = {
  logo: ReactNode;
  name: string;
};

const crmLogos: CrmLogoItem[] = [
  { logo: <SalesforceLogo className="h-auto w-6" />, name: "Salesforce" },
  { logo: <HubSpotLogo className="h-5 w-5" />, name: "HubSpot" },
  { logo: <FreshworksLogo className="h-5 w-5" />, name: "Freshworks" },
  { logo: <TwentyLogo className="h-6 w-6" />, name: "Twenty" },
];

type RecordField = {
  label: string;
  value: string;
};

type RecordSection = {
  fields: RecordField[];
  Icon: LucideIcon;
  title: string;
};

const recordSections: RecordSection[] = [
  {
    fields: [
      { label: "Deal name", value: "Kozo - Santa Monica Blvd" },
      { label: "Stage", value: "Pre-opening" },
      { label: "Est. opening", value: "Feb-Mar 2027" },
      { label: "Source", value: "OpeningSignal" },
    ],
    Icon: Handshake,
    title: "New deal",
  },
  {
    fields: [
      { label: "Name", value: "Kenji Mori" },
      { label: "Title", value: "Owner" },
      { label: "Phone", value: "(310) 555-0182" },
    ],
    Icon: UserRound,
    title: "New contact",
  },
];

function LeadCard() {
  return (
    <div className="w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_14px_36px_rgba(36,42,38,0.08)]">
      <div className="px-3.5 pb-3 pt-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900">Kozo</p>
            <p className="truncate text-[10.5px] text-slate-500">
              11800 Santa Monica Blvd, Los Angeles
            </p>
          </div>
          <span className="shrink-0 rounded-full border border-[#b8dfc8] bg-[#e3f6e9] px-2 py-0.5 text-[9.5px] font-semibold text-[#246545]">
            Pre-opening
          </span>
        </div>
        <p className="mt-1.5 text-[10.5px] text-slate-600">
          Est. opening <span className="font-semibold text-slate-900">Feb-Mar 2027</span>
        </p>
      </div>

      <div className="border-t border-slate-100 px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-800 text-[9.5px] font-semibold text-white">
            KM
          </span>
          <div className="min-w-0">
            <p className="truncate text-[11px] font-semibold text-slate-900">
              Kenji Mori
              <span className="font-normal text-slate-500"> · Owner</span>
            </p>
            <p className="flex items-center gap-1 text-[10px] text-slate-500">
              <Phone className="h-2.5 w-2.5" />
              (310) 555-0182
            </p>
            <p className="flex min-w-0 items-center gap-1 text-[10px] text-slate-500">
              <Mail className="h-2.5 w-2.5 shrink-0" />
              <span className="truncate">kenji@kozo.la</span>
            </p>
          </div>
        </div>
      </div>

      <div className="border-t border-slate-100 px-3.5 py-2.5">
        <span className="inline-flex h-7 items-center gap-1.5 rounded-md bg-[#17211c] px-3 text-[11px] font-semibold text-white">
          Export to CRM
          <ArrowUpRight className="h-3.5 w-3.5" />
        </span>
      </div>
    </div>
  );
}

function FlowArrow({ Arrow, className }: { Arrow: (props: LucideProps) => ReactNode; className: string }) {
  return (
    <div className={`flex flex-col items-center gap-1.5 ${className}`}>
      <div className="flex items-center -space-x-1.5">
        {crmLogos.map((crm) => (
          <span
            className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white shadow-sm"
            key={crm.name}
            title={crm.name}
          >
            {crm.logo}
          </span>
        ))}
      </div>
      <Arrow className="h-8 w-8 text-[#315748]" strokeWidth={1.75} />
    </div>
  );
}

function CrmRecord() {
  return (
    <div className="w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_14px_36px_rgba(36,42,38,0.08)]">
      {recordSections.map((section) => (
        <div className="border-b border-slate-100 last:border-b-0" key={section.title}>
          <div className="flex items-center gap-1.5 bg-slate-50 px-3.5 py-1.5">
            <section.Icon className="h-3.5 w-3.5 text-[#315748]" />
            <p className="text-[11px] font-semibold text-slate-900">{section.title}</p>
          </div>
          <dl className="px-3.5 py-1">
            {section.fields.map((field) => (
              <div className="flex items-center justify-between gap-2 py-1" key={field.label}>
                <dt className="shrink-0 text-[10px] text-slate-500">{field.label}</dt>
                <dd className="flex min-w-0 items-center gap-1 text-[10.5px] font-medium text-slate-900">
                  <span className="truncate">{field.value}</span>
                  <Check className="h-3 w-3 shrink-0 text-emerald-600" />
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
    </div>
  );
}

export default function CrmSyncAnimation() {
  return (
    <div className="grid w-full items-center gap-3 sm:grid-cols-[1fr_auto_1fr]">
      <LeadCard />
      <FlowArrow Arrow={MoveRight} className="hidden sm:flex" />
      <FlowArrow Arrow={MoveDown} className="flex sm:hidden" />
      <CrmRecord />
    </div>
  );
}

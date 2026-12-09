import { FreshworksLogo } from "@/components/integrations/FreshworksLogo";
import { HubSpotLogo } from "@/components/integrations/HubSpotLogo";
import { SalesforceLogo } from "@/components/integrations/SalesforceLogo";
import { TwentyLogo } from "@/components/integrations/TwentyLogo";
import { ArrowDown, ArrowRight, FileText, Hammer, Phone } from "lucide-react";
import type { ReactNode } from "react";

type RecordField = {
  label: string;
  value: string;
};

const recordFields: RecordField[] = [
  { label: "Company", value: "Kozo" },
  { label: "Contact", value: "Kenji Mori, Owner" },
  { label: "Phone", value: "(310) 555-0182" },
  { label: "Est. opening", value: "Feb-Mar 2027" },
  { label: "Lead source", value: "OpeningSignal" },
];

type OtherCrm = {
  logo: ReactNode;
  name: string;
};

const otherCrms: OtherCrm[] = [
  { logo: <HubSpotLogo className="h-4 w-4" />, name: "HubSpot" },
  { logo: <FreshworksLogo className="h-4 w-4" />, name: "Freshworks" },
  { logo: <TwentyLogo className="h-4 w-4" />, name: "Twenty" },
];

function LeadPanel() {
  return (
    <div className="w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_14px_36px_rgba(36,42,38,0.08)]">
      <div className="border-b border-slate-100 px-3.5 py-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900">Kozo</p>
            <p className="truncate text-[10.5px] text-slate-500">
              11800 Santa Monica Blvd, Los Angeles
            </p>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-[11px] font-semibold text-slate-900">Feb-Mar 2027</p>
            <p className="text-[9.5px] text-slate-400">Est. opening</p>
          </div>
        </div>
        <span className="mt-2.5 inline-flex h-7 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 text-[11px] font-medium text-slate-800 shadow-[0_0_0_3px_rgba(16,185,129,0.22)]">
          <SalesforceLogo className="h-auto w-5" />
          Export to Salesforce
        </span>
      </div>

      <div className="space-y-2 px-3.5 py-3">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-800 text-[9px] font-semibold text-white">
            KM
          </span>
          <div className="min-w-0">
            <p className="truncate text-[11px] font-medium text-slate-900">
              Kenji Mori · Owner
            </p>
            <p className="flex items-center gap-1 text-[10px] text-slate-500">
              <Phone className="h-2.5 w-2.5" />
              (310) 555-0182
            </p>
          </div>
        </div>
        <div className="space-y-1 border-t border-slate-100 pt-2 text-[10.5px] text-slate-600">
          <p className="flex items-center gap-1.5">
            <Hammer className="h-3 w-3 shrink-0 text-slate-400" />
            Tenant build-out permit · Nov 28
          </p>
          <p className="flex items-center gap-1.5">
            <FileText className="h-3 w-3 shrink-0 text-slate-400" />
            New business filing · Nov 26
          </p>
        </div>
      </div>
    </div>
  );
}

function SalesforceRecord() {
  return (
    <div className="w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_14px_36px_rgba(36,42,38,0.08)]">
      <div className="flex items-center gap-2 border-b border-slate-100 bg-[#f3f7fb] px-3.5 py-2.5">
        <SalesforceLogo className="h-auto w-7" />
        <div className="min-w-0">
          <p className="text-[9.5px] font-medium uppercase text-slate-500">Lead</p>
          <p className="truncate text-sm font-semibold text-slate-900">Kozo</p>
        </div>
      </div>
      <dl className="divide-y divide-slate-100 px-3.5">
        {recordFields.map((field) => (
          <div className="flex items-baseline justify-between gap-3 py-1.5" key={field.label}>
            <dt className="shrink-0 text-[10px] text-slate-500">{field.label}</dt>
            <dd className="min-w-0 truncate text-right text-[10.5px] font-medium text-slate-900">
              {field.value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export default function CrmSyncAnimation() {
  return (
    <div className="w-full">
      <div className="grid items-center gap-3 sm:grid-cols-[1fr_auto_1fr]">
        <LeadPanel />
        <div className="flex justify-center text-[#315748]">
          <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[#cfe0d6] bg-[#edf3ea]">
            <ArrowRight className="hidden h-4 w-4 sm:block" />
            <ArrowDown className="h-4 w-4 sm:hidden" />
          </span>
        </div>
        <SalesforceRecord />
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-[#62685f]">
        <span>Also exports to</span>
        {otherCrms.map((crm) => (
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#26332a]" key={crm.name}>
            {crm.logo}
            {crm.name}
          </span>
        ))}
      </div>
    </div>
  );
}

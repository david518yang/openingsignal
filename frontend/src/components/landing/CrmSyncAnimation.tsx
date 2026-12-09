import { FreshworksLogo } from "@/components/integrations/FreshworksLogo";
import { HubSpotLogo } from "@/components/integrations/HubSpotLogo";
import { SalesforceLogo } from "@/components/integrations/SalesforceLogo";
import { TwentyLogo } from "@/components/integrations/TwentyLogo";
import { Check } from "lucide-react";
import type { ReactNode } from "react";

type CrmTarget = {
  logo: ReactNode;
  name: string;
};

const crmTargets: CrmTarget[] = [
  { logo: <SalesforceLogo className="h-auto w-7" />, name: "Salesforce" },
  { logo: <HubSpotLogo className="h-6 w-6" />, name: "HubSpot" },
  { logo: <FreshworksLogo className="h-6 w-6" />, name: "Freshworks" },
  { logo: <TwentyLogo className="h-6 w-6" />, name: "Twenty" },
];

type LeadField = {
  label: string;
  value: string;
};

const leadFields: LeadField[] = [
  { label: "Company", value: "Kozo" },
  { label: "Address", value: "11800 Santa Monica Blvd, Los Angeles" },
  { label: "Opening window", value: "Feb-Mar 2027" },
  { label: "Owner", value: "Owner name and phone" },
  { label: "Evidence", value: "Permit, license and press links" },
];

export default function CrmSyncAnimation() {
  return (
    <div className="w-full max-w-[42rem] overflow-hidden rounded-[1.2rem] border border-[#ded7ca] bg-[#fffdf8] shadow-[0_18px_46px_rgba(36,42,38,0.07)]">
      <div className="border-b border-[#e8e1d5] bg-[#fbf8f2] px-4 py-3">
        <p className="text-base font-semibold text-[#1d271f]">Send to CRM</p>
        <p className="mt-0.5 text-xs leading-relaxed text-[#70786d]">
          One click creates the record with contacts, timing and sources.
        </p>
      </div>

      <div className="grid gap-3 p-3 sm:grid-cols-[1.15fr_1fr] sm:p-4">
        <div className="rounded-[0.9rem] border border-[#e6dfd3] bg-[#fbf8f2] p-3">
          <p className="text-[10px] font-semibold uppercase text-[#8a867c]">
            Lead fields
          </p>
          <dl className="mt-2 space-y-1.5">
            {leadFields.map((field) => (
              <div
                className="flex min-w-0 items-baseline justify-between gap-3 rounded-[0.6rem] bg-white/80 px-2.5 py-1.5 ring-1 ring-inset ring-black/[0.05]"
                key={field.label}
              >
                <dt className="shrink-0 text-[10.5px] font-semibold text-[#26332a]">
                  {field.label}
                </dt>
                <dd className="min-w-0 truncate text-right text-[10.5px] text-[#667267]">
                  {field.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-1">
          {crmTargets.map((target) => (
            <li
              className="flex items-center justify-between gap-2 rounded-[0.8rem] border border-[#e6dfd3] bg-white px-3 py-2.5"
              key={target.name}
            >
              <span className="flex min-w-0 items-center gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center">
                  {target.logo}
                </span>
                <span className="truncate text-sm font-semibold text-[#1d271f]">
                  {target.name}
                </span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#b8dfc8] bg-[#e3f6e9] px-2 py-0.5 text-[10px] font-semibold text-[#246545]">
                <Check className="h-3 w-3" />
                <span className="hidden sm:inline">Synced</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

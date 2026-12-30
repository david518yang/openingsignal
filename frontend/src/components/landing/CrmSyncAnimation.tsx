import { FreshworksLogo } from "@/components/integrations/FreshworksLogo";
import { HubSpotLogo } from "@/components/integrations/HubSpotLogo";
import { SalesforceLogo } from "@/components/integrations/SalesforceLogo";
import { TwentyLogo } from "@/components/integrations/TwentyLogo";
import { motion } from "framer-motion";
import {
  ArrowUpRight,
  CalendarClock,
  Check,
  Handshake,
  Layers,
  Mail,
  MapPin,
  MoveDown,
  MoveRight,
  Phone,
  UtensilsCrossed,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { buildIn, buildInPart } from "./buildIn";

type CrmLogoItem = {
  logo: ReactNode;
  name: string;
};

const crmLogos: CrmLogoItem[] = [
  { logo: <SalesforceLogo className="h-auto w-5" />, name: "Salesforce" },
  { logo: <HubSpotLogo className="h-4 w-4" />, name: "HubSpot" },
  { logo: <FreshworksLogo className="h-4 w-4" />, name: "Freshworks" },
  { logo: <TwentyLogo className="h-5 w-5" />, name: "Twenty" },
];

const cardClass =
  "w-full overflow-hidden rounded-2xl border border-[#e3dccf] bg-white shadow-[0_18px_44px_rgba(36,42,38,0.09)]";

function Stat({ Icon, label, value }: { Icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-xl bg-[#f6f3ec] px-2.5 py-2">
      <p className="flex items-center gap-1 text-[9px] font-semibold uppercase text-[#8a867c]">
        <Icon className="h-3 w-3" />
        {label}
      </p>
      <p className="mt-0.5 truncate text-[11.5px] font-semibold text-[#1d271f]">{value}</p>
    </div>
  );
}

/** What OpeningSignal knows about the place. */
function LeadCard() {
  return (
    <div className={cardClass}>
      <div className="p-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#e3f6e9] text-[#246545]">
            <UtensilsCrossed className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[15px] font-semibold leading-tight text-[#1d271f]">Kozo</p>
            <p className="mt-1 flex items-center gap-1 text-[11px] text-[#70786d]">
              <MapPin className="h-3 w-3 shrink-0" />
              <span className="truncate">Santa Monica Blvd, LA</span>
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <Stat Icon={CalendarClock} label="Opening" value="Feb 2027" />
          <Stat Icon={Layers} label="Evidence" value="3 sources" />
        </div>

        <span className="mt-4 flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[#17211c] text-[12.5px] font-semibold text-white">
          Export to CRM
          <ArrowUpRight className="h-4 w-4" />
        </span>
      </div>
    </div>
  );
}

function RecordLabel({ children }: { children: string }) {
  return <p className="text-[9.5px] font-semibold uppercase text-[#6f685d]">{children}</p>;
}

/** What the export creates. It shows only what the lead card does not. */
function CrmRecord() {
  return (
    <motion.div variants={buildInPart} className={cardClass}>
      <div className="flex items-center justify-between gap-2 border-b border-[#efe9df] px-4 py-2.5">
        <div className="flex items-center -space-x-1">
          {crmLogos.map((crm) => (
            <span
              className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white"
              key={crm.name}
              title={crm.name}
            >
              {crm.logo}
            </span>
          ))}
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#e3f6e9] px-2 py-0.5 text-[10px] font-semibold text-[#246545]">
          <Check className="h-3 w-3" />
          Created
        </span>
      </div>

      <motion.div variants={buildInPart} className="flex items-center gap-2.5 border-b border-[#efe9df] px-4 py-3.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#e7f2fb] text-[#2d587d]">
          <Handshake className="h-[18px] w-[18px]" />
        </span>
        <div className="min-w-0">
          <RecordLabel>New opportunity</RecordLabel>
          <p className="truncate text-[13px] font-semibold text-[#1d271f]">Kozo</p>
        </div>
      </motion.div>

      <motion.div variants={buildInPart} className="flex items-center justify-between gap-2 px-4 py-3.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#233f34] text-[11px] font-semibold text-white lg:max-xl:hidden">
            KM
          </span>
          <div className="min-w-0">
            <RecordLabel>New contact</RecordLabel>
            <p className="truncate text-[13px] font-semibold text-[#1d271f]">Kenji Mori</p>
          </div>
        </div>
        <div className="shrink-0 space-y-1 text-[11px] font-medium text-[#3d4a40]">
          <p className="flex items-center gap-1.5">
            <Phone className="h-3 w-3 shrink-0 text-[#315748]" />
            (310) 555-0182
          </p>
          <p className="flex items-center gap-1.5">
            <Mail className="h-3 w-3 shrink-0 text-[#315748]" />
            kenji@kozo.la
          </p>
        </div>
      </motion.div>
    </motion.div>
  );
}

export default function CrmSyncAnimation() {
  return (
    <motion.div {...buildIn} className="grid w-full items-center gap-4 sm:grid-cols-[1fr_auto_1fr]">
      <LeadCard />
      <motion.div variants={buildInPart} className="flex justify-center text-[#315748]">
        <MoveRight className="hidden h-7 w-7 sm:block" strokeWidth={1.75} aria-hidden="true" />
        <MoveDown className="h-7 w-7 sm:hidden" strokeWidth={1.75} aria-hidden="true" />
      </motion.div>
      <CrmRecord />
    </motion.div>
  );
}

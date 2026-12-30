import { FreshworksLogo } from "@/components/integrations/FreshworksLogo";
import { HubSpotLogo } from "@/components/integrations/HubSpotLogo";
import { SalesforceLogo } from "@/components/integrations/SalesforceLogo";
import { TwentyLogo } from "@/components/integrations/TwentyLogo";
import { motion } from "framer-motion";
import {
  ArrowUpRight,
  CalendarClock,
  Check,
  Flag,
  Handshake,
  Layers,
  Mail,
  MapPin,
  MoveDown,
  MoveRight,
  Phone,
  UtensilsCrossed,
} from "lucide-react";
import type { LucideIcon, LucideProps } from "lucide-react";
import type { ReactNode } from "react";
import { buildIn, buildInPart } from "./buildIn";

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

function ContactChip({ Icon, value }: { Icon: LucideIcon; value: string }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1 rounded-full border border-[#e3dccf] bg-white px-2 py-0.5 text-[10px] font-medium text-[#3d4a40]">
      <Icon className="h-3 w-3 shrink-0 text-[#315748]" />
      <span className="truncate">{value}</span>
    </span>
  );
}

function OwnerRow({ showRole }: { showRole: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#233f34] text-[11px] font-semibold text-white">
        KM
      </span>
      <div className="min-w-0">
        <p className="truncate text-[12px] font-semibold text-[#1d271f]">Kenji Mori</p>
        {showRole ? <p className="text-[10px] font-medium text-[#8a867c]">Owner</p> : null}
      </div>
    </div>
  );
}

function LeadCard() {
  return (
    <div className={cardClass}>
      <div className="p-4">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#e3f6e9] text-[#246545]">
            <UtensilsCrossed className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="truncate text-[15px] font-semibold leading-tight text-[#1d271f]">Kozo</p>
              <span className="shrink-0 rounded-full bg-[#e3f6e9] px-2 py-0.5 text-[9.5px] font-semibold text-[#246545]">
                Pre-opening
              </span>
            </div>
            <p className="mt-1 flex items-center gap-1 text-[10.5px] text-[#70786d]">
              <MapPin className="h-3 w-3 shrink-0" />
              <span className="truncate">Santa Monica Blvd, Los Angeles</span>
            </p>
          </div>
        </div>

        <div className="mt-3.5 grid grid-cols-2 gap-2">
          <Stat Icon={CalendarClock} label="Opening" value="Feb-Mar 2027" />
          <Stat Icon={Layers} label="Evidence" value="3 sources" />
        </div>

        <div className="mt-3.5">
          <OwnerRow showRole />
          <div className="mt-2 flex flex-wrap gap-1.5 pl-[2.875rem]">
            <ContactChip Icon={Phone} value="(310) 555-0182" />
            <ContactChip Icon={Mail} value="kenji@kozo.la" />
          </div>
        </div>
      </div>

      <div className="px-4 pb-4">
        <span className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-[#17211c] text-[12px] font-semibold text-white">
          Export to CRM
          <ArrowUpRight className="h-4 w-4" />
        </span>
      </div>
    </div>
  );
}

function FlowArrow({ Arrow, className }: { Arrow: (props: LucideProps) => ReactNode; className: string }) {
  return (
    <motion.div variants={buildInPart} className={`flex-col items-center gap-1.5 ${className}`}>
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
    </motion.div>
  );
}

function CrmRecord() {
  return (
    <motion.div variants={buildInPart} className={cardClass}>
      <div className="flex items-center justify-between border-b border-[#efe9df] px-4 py-2.5">
        <p className="text-[10px] font-semibold uppercase text-[#8a867c]">CRM record</p>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#e3f6e9] px-2 py-0.5 text-[9.5px] font-semibold text-[#246545]">
          <Check className="h-3 w-3" />
          Created
        </span>
      </div>

      <div className="p-4">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#e7f2fb] text-[#2d587d]">
            <Handshake className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-[9.5px] font-semibold uppercase text-[#2d587d]">New deal</p>
            <p className="truncate text-[15px] font-semibold leading-tight text-[#1d271f]">
              Kozo - Santa Monica Blvd
            </p>
          </div>
        </div>

        <div className="mt-3.5 grid grid-cols-2 gap-2">
          <Stat Icon={Flag} label="Stage" value="Pre-opening" />
          <Stat Icon={CalendarClock} label="Est. opening" value="Feb-Mar 2027" />
        </div>

        <motion.div variants={buildInPart} className="mt-3.5 rounded-xl border border-dashed border-[#e3dccf] p-3">
          <p className="mb-2 text-[9.5px] font-semibold uppercase text-[#8a867c]">New contact</p>
          <OwnerRow showRole={false} />
          <div className="mt-2 flex flex-wrap gap-1.5">
            <ContactChip Icon={Phone} value="(310) 555-0182" />
            <ContactChip Icon={Mail} value="kenji@kozo.la" />
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}

export default function CrmSyncAnimation() {
  return (
    <motion.div {...buildIn} className="grid w-full items-center gap-4 sm:grid-cols-[1fr_auto_1fr]">
      <LeadCard />
      <FlowArrow Arrow={MoveRight} className="hidden sm:flex" />
      <FlowArrow Arrow={MoveDown} className="flex sm:hidden" />
      <CrmRecord />
    </motion.div>
  );
}

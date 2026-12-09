import {
  CalendarClock,
  Dumbbell,
  FileText,
  Fuel,
  MapPin,
  PawPrint,
  Scissors,
  Shirt,
  ShoppingBasket,
  Wine,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

type RetailKind = {
  Icon: LucideIcon;
  label: string;
  /** Icon tile and kind-label colors. */
  tile: string;
  text: string;
};

const GROCERY: RetailKind = {
  Icon: ShoppingBasket,
  label: "Grocery",
  tile: "bg-[#e3f6e9] text-[#246545]",
  text: "text-[#246545]",
};

const BOTTLE_SHOP: RetailKind = {
  Icon: Wine,
  label: "Bottle shop",
  tile: "bg-[#f8e9ee] text-[#8a2843]",
  text: "text-[#8a2843]",
};

const GYM: RetailKind = {
  Icon: Dumbbell,
  label: "Gym",
  tile: "bg-[#e7f2fb] text-[#2d587d]",
  text: "text-[#2d587d]",
};

const CONVENIENCE: RetailKind = {
  Icon: Fuel,
  label: "Convenience store",
  tile: "bg-[#fff2c6] text-[#7a5513]",
  text: "text-[#7a5513]",
};

type RetailLead = {
  city: string;
  kind: RetailKind;
  name: string;
  opening: string;
  operator: string;
  signal: string;
};

const retailLeads: RetailLead[] = [
  {
    city: "Miami, FL",
    kind: GROCERY,
    name: "Luna Verde Market",
    opening: "Feb 2027",
    operator: "Independent",
    signal: "Certificate of use filed",
  },
  {
    city: "Austin, TX",
    kind: BOTTLE_SHOP,
    name: "Oak & Barrel Wine Co.",
    opening: "Mar 2027",
    operator: "Independent",
    signal: "Liquor permit application",
  },
  {
    city: "San Diego, CA",
    kind: GYM,
    name: "Ironside Strength Club",
    opening: "Spring 2027",
    operator: "Local expansion",
    signal: "Tenant build-out permit",
  },
  {
    city: "Houston, TX",
    kind: CONVENIENCE,
    name: "Bayside Food Mart",
    opening: "Jan 2027",
    operator: "Independent",
    signal: "Fuel and retail permit",
  },
];

type KindChip = {
  Icon: LucideIcon;
  label: string;
};

const kindChips: KindChip[] = [
  { Icon: ShoppingBasket, label: "Grocery" },
  { Icon: Wine, label: "Bottle shop" },
  { Icon: Fuel, label: "Convenience" },
  { Icon: Dumbbell, label: "Fitness" },
  { Icon: Scissors, label: "Salon" },
  { Icon: Shirt, label: "Apparel" },
  { Icon: PawPrint, label: "Pet" },
];

export default function RetailLeadsAnimation() {
  return (
    <div className="w-full max-w-[42rem] overflow-hidden rounded-[1.2rem] border border-[#ded7ca] bg-[#fffdf8] shadow-[0_18px_46px_rgba(36,42,38,0.07)]">
      <div className="border-b border-[#e8e1d5] bg-[#fbf8f2] px-4 py-3">
        <p className="text-base font-semibold text-[#1d271f]">Retail openings</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {kindChips.map((chip) => (
            <span
              className="inline-flex items-center gap-1 rounded-full border border-[#ded7ca] bg-white px-2 py-0.5 text-[10px] font-semibold text-[#5c625a]"
              key={chip.label}
            >
              <chip.Icon className="h-3 w-3 text-[#315748]" />
              {chip.label}
            </span>
          ))}
        </div>
      </div>

      <ul className="grid gap-2 p-3 sm:grid-cols-2 sm:p-4">
        {retailLeads.map((lead) => (
          <li
            className="flex min-w-0 gap-3 rounded-[0.9rem] border border-[#e6dfd3] bg-white p-3"
            key={lead.name}
          >
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[0.7rem] ${lead.kind.tile}`}
            >
              <lead.kind.Icon className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex min-w-0 items-start justify-between gap-2">
                <p className="min-w-0 truncate text-sm font-semibold text-[#1d271f]">
                  {lead.name}
                </p>
                <span className="shrink-0 rounded-full border border-[#b8dfc8] bg-[#e3f6e9] px-1.5 py-0.5 text-[9px] font-semibold text-[#246545]">
                  Pre-opening
                </span>
              </div>
              <p className={`mt-0.5 text-[10.5px] font-semibold ${lead.kind.text}`}>
                {lead.kind.label}
                <span className="font-medium text-[#8a867c]"> · {lead.operator}</span>
              </p>
              <div className="mt-1.5 space-y-0.5 text-[10.5px] text-[#667267]">
                <p className="flex items-center gap-1.5">
                  <MapPin className="h-3 w-3 shrink-0 text-[#8a867c]" />
                  {lead.city}
                </p>
                <p className="flex min-w-0 items-center gap-1.5">
                  <FileText className="h-3 w-3 shrink-0 text-[#8a867c]" />
                  <span className="truncate">{lead.signal}</span>
                </p>
                <p className="flex items-center gap-1.5">
                  <CalendarClock className="h-3 w-3 shrink-0 text-[#8a867c]" />
                  Est. opening {lead.opening}
                </p>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

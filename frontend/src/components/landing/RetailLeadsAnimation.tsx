import { CalendarClock, FileText, MapPin } from "lucide-react";

type RetailLead = {
  city: string;
  kind: string;
  name: string;
  opening: string;
  operator: string;
  signal: string;
};

const retailLeads: RetailLead[] = [
  {
    city: "Miami, FL",
    kind: "Grocery",
    name: "Luna Verde Market",
    opening: "Feb 2027",
    operator: "Independent",
    signal: "Certificate of use filed",
  },
  {
    city: "Austin, TX",
    kind: "Bottle shop",
    name: "Oak & Barrel Wine Co.",
    opening: "Mar 2027",
    operator: "Independent",
    signal: "Liquor permit application",
  },
  {
    city: "San Diego, CA",
    kind: "Fitness studio",
    name: "Tidewater Pilates",
    opening: "Spring 2027",
    operator: "Local expansion",
    signal: "Tenant build-out permit",
  },
  {
    city: "Houston, TX",
    kind: "Convenience store",
    name: "Bayside Food Mart",
    opening: "Jan 2027",
    operator: "Independent",
    signal: "Fuel and retail permit",
  },
];

const kindChips = ["Grocery", "Bottle shop", "Convenience", "General retail", "Fitness", "Salon"];

export default function RetailLeadsAnimation() {
  return (
    <div className="w-full max-w-[42rem] overflow-hidden rounded-[1.2rem] border border-[#ded7ca] bg-[#fffdf8] shadow-[0_18px_46px_rgba(36,42,38,0.07)]">
      <div className="border-b border-[#e8e1d5] bg-[#fbf8f2] px-4 py-3">
        <p className="text-base font-semibold text-[#1d271f]">Retail openings</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {kindChips.map((chip) => (
            <span
              className="rounded-full border border-[#ded7ca] bg-white px-2 py-0.5 text-[10px] font-semibold text-[#5c625a]"
              key={chip}
            >
              {chip}
            </span>
          ))}
        </div>
      </div>

      <ul className="grid gap-2 p-3 sm:grid-cols-2 sm:p-4">
        {retailLeads.map((lead) => (
          <li
            className="flex min-w-0 flex-col rounded-[0.9rem] border border-[#e6dfd3] bg-white p-3"
            key={lead.name}
          >
            <div className="flex min-w-0 items-start justify-between gap-2">
              <p className="min-w-0 truncate text-sm font-semibold text-[#1d271f]">
                {lead.name}
              </p>
              <span className="shrink-0 rounded-full border border-[#b8dfc8] bg-[#e3f6e9] px-2 py-0.5 text-[9.5px] font-semibold text-[#246545]">
                Pre-opening
              </span>
            </div>
            <p className="mt-1 text-[10.5px] font-semibold text-[#315748]">
              {lead.kind} · {lead.operator}
            </p>
            <div className="mt-2 space-y-1 text-[10.5px] text-[#667267]">
              <p className="flex items-center gap-1.5">
                <MapPin className="h-3 w-3 shrink-0 text-[#8a867c]" />
                {lead.city}
              </p>
              <p className="flex items-center gap-1.5">
                <FileText className="h-3 w-3 shrink-0 text-[#8a867c]" />
                <span className="truncate">{lead.signal}</span>
              </p>
              <p className="flex items-center gap-1.5">
                <CalendarClock className="h-3 w-3 shrink-0 text-[#8a867c]" />
                Est. opening {lead.opening}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

import { motion } from "framer-motion";
import {
  BadgeCheck,
  Building2,
  Mail,
  Phone,
  Users,
} from "lucide-react";
import { buildIn, buildInPart } from "./buildIn";

const contacts = [
  {
    email: "david@coastalbrew.co",
    initials: "DP",
    name: "David Park",
    phone: "(310) 555-0147",
    role: "Owner",
  },
  {
    email: "sarah@coastalbrew.co",
    initials: "SC",
    name: "Sarah Chen",
    phone: "(310) 555-0293",
    role: "General Manager",
  },
];

export default function EnrichmentAnimation() {
  return (
    <motion.div {...buildIn} className="w-full max-w-3xl overflow-hidden rounded-[1.35rem] border border-[#ded7ca] bg-[#fffdf8] shadow-[0_24px_70px_rgba(36,42,38,0.08)]">
      <div className="flex flex-col gap-4 border-b border-[#e8e1d5] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[0.85rem] border border-[#d9e0d4] bg-[#edf3ea]">
            <Building2 className="h-[18px] w-[18px] text-[#315748]" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-base font-semibold text-[#1d271f]">
              Coastal Brewing Co
            </p>
            <p className="mt-0.5 truncate text-xs text-[#70786d]">
              2847 Ocean Ave, Santa Monica
            </p>
          </div>
        </div>
        <span className="inline-flex w-fit items-center gap-2 rounded-full border border-[#d9e0d4] bg-[#edf3ea] px-3 py-1 text-xs font-semibold text-[#315748]">
          <Users className="h-3.5 w-3.5" />
          2 verified contacts
        </span>
      </div>

      <div className="grid gap-3 p-4 sm:grid-cols-2 sm:p-5">
        {contacts.map((contact) => (
          <article
            className="rounded-[1rem] border border-[#e3dccf] bg-[#fbf8f2] p-4"
            key={contact.email}
          >
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[0.9rem] bg-[#233f34] text-sm font-semibold text-white">
                {contact.initials}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <p className="truncate text-sm font-semibold text-[#1f2c24]">
                    {contact.name}
                  </p>
                  <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-[#2f765b]" />
                </div>
                <p className="mt-0.5 text-xs font-medium text-[#697267]">
                  {contact.role}
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-2.5">
              <motion.div variants={buildInPart} className="flex items-center gap-2 text-sm text-[#344138]">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[0.55rem] border border-[#e2dbcf] bg-white">
                  <Phone className="h-3.5 w-3.5 text-[#667267]" />
                </span>
                <span className="truncate font-medium">{contact.phone}</span>
              </motion.div>
              <motion.div variants={buildInPart} className="flex items-center gap-2 text-sm text-[#344138]">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[0.55rem] border border-[#e2dbcf] bg-white">
                  <Mail className="h-3.5 w-3.5 text-[#667267]" />
                </span>
                <span className="truncate font-medium">{contact.email}</span>
              </motion.div>
            </div>
          </article>
        ))}
      </div>
    </motion.div>
  );
}

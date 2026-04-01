"use client";

import { Users, Phone, Mail, BadgeCheck, Building2 } from "lucide-react";

const contacts = [
  {
    initials: "DP",
    initialsBg: "bg-slate-800",
    name: "David Park",
    role: "Owner",
    phone: "(310) 555-0147",
    email: "d.park@coastal.co",
    verified: true,
  },
  {
    initials: "SC",
    initialsBg: "bg-emerald-700",
    name: "Sarah Chen",
    role: "General Manager",
    phone: "(310) 555-0293",
    email: "s.chen@coastal.co",
    verified: true,
  },
];

export default function EnrichmentAnimation() {
  return (
    <div className="w-full max-w-md sm:max-w-xl lg:max-w-2xl rounded-2xl bg-white border border-slate-200 shadow-lg shadow-slate-900/5 overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center">
            <Building2 className="w-4.5 h-4.5 text-slate-600" />
          </div>
          <div>
            <p className="text-base font-semibold text-slate-900">Coastal Brewing Co</p>
            <p className="text-xs text-slate-400">2847 Ocean Ave, Santa Monica</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
          <Users className="w-3.5 h-3.5" />
          <span className="text-xs font-semibold">2 contacts</span>
        </div>
      </div>

      {/* Contacts */}
      <div className="p-4 sm:p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {contacts.map((contact) => (
            <div
              key={contact.name}
              className="rounded-xl border border-slate-100 bg-slate-50/50 p-4 hover:border-slate-200 transition-colors"
            >
              {/* Avatar + Name */}
              <div className="flex items-center gap-2.5">
                <div
                  className={`w-10 h-10 ${contact.initialsBg} rounded-xl flex items-center justify-center text-white font-mono text-xs shrink-0`}
                >
                  {contact.initials}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="font-semibold text-slate-900 text-sm">{contact.name}</p>
                    {contact.verified && (
                      <BadgeCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    )}
                  </div>
                  <p className="text-xs text-slate-400">{contact.role}</p>
                </div>
              </div>

              {/* Contact details */}
              <div className="mt-3 space-y-2">
                <div className="flex items-center gap-2 text-xs">
                  <div className="w-6 h-6 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0">
                    <Phone className="w-3 h-3 text-slate-500" />
                  </div>
                  <span className="font-mono text-slate-700">{contact.phone}</span>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <div className="w-6 h-6 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0">
                    <Mail className="w-3 h-3 text-slate-500" />
                  </div>
                  <span className="font-mono text-slate-700 truncate">{contact.email}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

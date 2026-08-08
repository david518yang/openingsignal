"use client";

import { Mail } from "lucide-react";
import type { Restaurant } from "@/lib/api";
import { normalizeEmails } from "@/lib/restaurant-contacts";
import { RestaurantEmails } from "../RestaurantEmails";

interface DetailPanelEmailsProps {
  restaurant: Restaurant;
}

/**
 * Lead emails, rendered in the contacts region of the panel next to
 * DetailPanelPhoneNumbers. Emails used to live inside the evidence feed's
 * "Business Details" card, which presented lead-row contact fields as if they
 * were an evidence record; contacts belong with contacts.
 */
export function DetailPanelEmails({ restaurant }: DetailPanelEmailsProps) {
  const emails = normalizeEmails(restaurant.emails);
  if (!emails.length) return null;

  return (
    <div className="px-3 md:px-4">
      <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-gray-700">
        <Mail className="h-3.5 w-3.5" />
        Emails ({emails.length})
      </h3>
      <RestaurantEmails value={restaurant.emails} className="space-y-1" />
    </div>
  );
}

"use client";

import { Phone } from "lucide-react";
import type { Restaurant } from "@/lib/api";
import {
  formatPhoneContactSubtitle,
  formatPhoneProvenance,
  shouldDisplayPhoneNotes,
  normalizePhoneNumbers,
} from "@/lib/restaurant-contacts";
import { formatPhoneForDisplay, formatPhoneForTel } from "./helpers";

interface DetailPanelPhoneNumbersProps {
  restaurant: Restaurant;
}

export function DetailPanelPhoneNumbers({ restaurant }: DetailPanelPhoneNumbersProps) {
  const phones = normalizePhoneNumbers(restaurant.phone_numbers);
  if (!phones.length) return null;

  return (
    <div className="px-3 md:px-4">
      <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-gray-700">
        <Phone className="h-3.5 w-3.5" />
        Phone Numbers ({phones.length})
      </h3>
      <div className="space-y-1.5">
        {phones.slice(0, 8).map((phone, idx) => {
          const display = formatPhoneForDisplay(phone.number) || phone.number;
          const href = formatPhoneForTel(phone.number);
          const subtitle = formatPhoneContactSubtitle(phone);
          const provenance = formatPhoneProvenance(phone);
          const sourceUrl =
            typeof phone.source_url === "string" && /^https?:\/\//i.test(phone.source_url)
              ? phone.source_url
              : null;
          const showNotes = shouldDisplayPhoneNotes(phone);
          return (
            <div
              key={`${phone.number}-${idx}`}
              className="rounded-lg border border-gray-200 bg-white px-2.5 py-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  {href ? (
                    <a
                      href={`tel:${href}`}
                      className="text-xs font-medium text-blue-700 hover:underline"
                    >
                      {display}
                    </a>
                  ) : (
                    <div className="text-xs font-medium text-gray-900">{display}</div>
                  )}
                  {sourceUrl && provenance ? (
                    <div className="mt-0.5 truncate text-[11px] text-gray-500">
                      {phone.person_name ? <span>{phone.person_name} · </span> : null}
                      <a
                        href={sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:underline"
                        title={`Open source page: ${sourceUrl}`}
                      >
                        {provenance}
                      </a>
                    </div>
                  ) : subtitle ? (
                    <div className="mt-0.5 truncate text-[11px] text-gray-500">
                      {subtitle}
                    </div>
                  ) : null}
                </div>
              </div>
              {showNotes ? (
                <p className="mt-1 text-[11px] text-gray-400">{phone.notes}</p>
              ) : null}
            </div>
          );
        })}
        {phones.length > 8 ? (
          <p className="text-center text-[11px] text-gray-400">
            +{phones.length - 8} more
          </p>
        ) : null}
      </div>
    </div>
  );
}

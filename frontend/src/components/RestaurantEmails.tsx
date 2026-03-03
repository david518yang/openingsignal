"use client";

import React from "react";
import { normalizeEmails } from "@/lib/restaurant-contacts";

export function RestaurantEmails({
  value,
  className,
}: {
  value: unknown;
  className?: string;
}) {
  const emails = normalizeEmails(value);

  if (!emails.length) {
    return (
      <div className={className ?? "text-sm text-gray-500"}>No email found</div>
    );
  }

  return (
    <ul className={className ?? "space-y-2"}>
      {emails.map((email, idx) => {
        const address = email.address?.trim();
        if (!address) return null;

        return (
          <li key={`${address}-${idx}`} className="rounded border px-3 py-2">
            <div className="font-medium">
              <a
                href={`mailto:${address}`}
                className="text-blue-600 hover:underline"
              >
                {address}
              </a>
            </div>
            <div className="text-sm text-gray-600">
              {email.person_name ? <span>{email.person_name}</span> : null}
              {email.person_name && email.source ? " · " : null}
              {email.source ? <span>{email.source}</span> : null}
            </div>
            {email.notes ? (
              <div className="text-xs text-gray-500">{email.notes}</div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

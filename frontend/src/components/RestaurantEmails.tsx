"use client";

import React from "react";
import { isNoLinkUrl } from "@/lib/customer-source-links";
import { normalizeOutreachEmails } from "@/lib/restaurant-contacts";

export function RestaurantEmails({
  value,
  className,
}: {
  value: unknown;
  className?: string;
}) {
  const emails = normalizeOutreachEmails(value);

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

        const personName = typeof email.person_name === "string" ? email.person_name : null;
        const source = typeof email.source === "string" ? email.source : null;
        const sourceTitle = typeof email.source_title === "string" ? email.source_title : null;

        const sourceUrl =
          typeof email.source_url === "string" && /^https?:\/\//i.test(email.source_url) && !isNoLinkUrl(email.source_url)
            ? email.source_url
            : null;

        const notes = typeof email.notes === "string" ? email.notes : null;
        const sourceLabel = sourceTitle || source;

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
              {personName ? <span>{personName}</span> : null}
              {personName && sourceLabel ? " · " : null}
              {sourceLabel && sourceUrl ? (
                <a
                  href={sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 hover:underline"
                  title={`Open source page: ${sourceUrl}`}
                >
                  {sourceLabel}
                </a>
              ) : sourceLabel ? (
                <span>{sourceLabel}</span>
              ) : null}
            </div>
            {notes ? (
              <div className="text-xs text-gray-500">{notes}</div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

"use client";

import type { LeadPhoto, Restaurant } from "@/lib/api";

interface DetailPanelInstagramProps {
  restaurant: Restaurant;
}

/**
 * The official Instagram account, when one has been resolved for the lead.
 *
 * 2,665 of the 6,400 visible leads carry a verified `instagram_handle`, and the
 * photo pipeline already stores that account's posts — but the account itself
 * never appeared in the panel: its photos were mixed into the generic hero and
 * its handle was a chip in the evidence feed. A live, posting account is one of
 * the strongest "this opening is real" signals a rep has, so it gets its own
 * component with the brand's own visual language.
 */
export function DetailPanelInstagram({ restaurant }: DetailPanelInstagramProps) {
  const handle = restaurant.instagram_handle?.trim().replace(/^@/, "");
  if (!handle) return null;

  const profileUrl =
    typeof restaurant.instagram_url === "string" &&
    /^https?:\/\//i.test(restaurant.instagram_url)
      ? restaurant.instagram_url
      : `https://instagram.com/${handle}`;

  const photos = (restaurant.photos ?? []).filter(
    (photo): photo is LeadPhoto =>
      Boolean(photo?.public_url) && isInstagramSource(photo?.source)
  );
  const grid = photos.slice(0, 3);
  const latestCaption = grid.find((photo) => photo.caption?.trim())?.caption?.trim();

  return (
    <div className="px-3 md:px-4">
      <h3 className="mb-2 text-xs font-semibold text-gray-700">Instagram</h3>

      <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
        {/* The brand gradient runs pink → orange → yellow left to right, the
            same order as the Instagram glyph itself. */}
        <a
          href={profileUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-2 bg-[linear-gradient(100deg,#D62976_0%,#E1306C_25%,#F77737_65%,#FDD871_100%)] px-3 py-2 transition-opacity hover:opacity-95"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icons/Instagram_icon.webp"
            alt=""
            className="h-5 w-5 flex-shrink-0 rounded-md object-contain"
          />
          <span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold text-white drop-shadow-sm">
            @{handle}
          </span>
          <span className="flex-shrink-0 text-[11px] font-medium text-white/95">
            Open profile ↗
          </span>
        </a>

        {grid.length > 0 && (
          <div className="grid grid-cols-3 gap-[2px]">
            {grid.map((photo) => {
              const postUrl = isInstagramPostUrl(photo.source_url)
                ? photo.source_url!
                : profileUrl;
              return (
                <a
                  key={photo.id}
                  href={postUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="relative block aspect-square overflow-hidden bg-gray-100"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photo.public_url}
                    alt={photo.caption ?? "Instagram post"}
                    className="h-full w-full object-cover transition-transform duration-200 hover:scale-105"
                    loading="lazy"
                  />
                </a>
              );
            })}
          </div>
        )}

        {latestCaption && (
          <p className="px-3 py-2 text-[11px] leading-relaxed text-gray-600">
            <span className="font-semibold text-gray-700">Latest</span>
            <span className="text-gray-400"> · </span>
            <span className="line-clamp-2">{latestCaption}</span>
          </p>
        )}
      </div>
    </div>
  );
}

function isInstagramSource(source: unknown): boolean {
  return (
    typeof source === "string" &&
    /\b(?:instagram|ig)\b/i.test(source.replace(/[_:.-]+/g, " "))
  );
}

function isInstagramPostUrl(value: unknown): boolean {
  if (typeof value !== "string") return false;
  try {
    const parsed = new URL(value);
    return (
      parsed.hostname.toLowerCase().replace(/^www\./, "") === "instagram.com" &&
      /^\/(?:p|reel|tv)\//i.test(parsed.pathname)
    );
  } catch {
    return false;
  }
}

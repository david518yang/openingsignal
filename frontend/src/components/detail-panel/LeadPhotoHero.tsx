"use client";

import { useState } from "react";
import Image from "next/image";
import { LeadPhoto } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Camera, Instagram, Building2, MapPin, Image as ImageIcon } from "lucide-react";

const SOURCE_LABELS: Record<string, { label: string; Icon: React.ComponentType<{ className?: string }> }> = {
  instagram_community_feed: { label: "Instagram", Icon: Instagram },
  loopnet: { label: "LoopNet", Icon: Building2 },
  "loopnet:primary_photo": { label: "LoopNet", Icon: Building2 },
  street_view: { label: "Street View", Icon: MapPin },
  yelp_listing: { label: "Yelp", Icon: ImageIcon },
  manual: { label: "Photo", Icon: Camera },
};

const PHOTO_TYPE_LABELS: Record<string, string> = {
  storefront: "Storefront",
  sign: "Signage",
  coming_soon_sign: "Coming Soon Sign",
  construction: "Buildout",
  exterior: "Exterior",
  interior: "Interior",
  street_view: "Street View",
};

function sourceMeta(source: string): { label: string; Icon: React.ComponentType<{ className?: string }> } {
  return SOURCE_LABELS[source] ?? { label: source.replace(/_/g, " "), Icon: Camera };
}

export function LeadPhotoHero({ photos }: { photos: LeadPhoto[] | null | undefined }) {
  const usable = (photos ?? []).filter((p) => Boolean(p?.public_url));
  const [activeIdx, setActiveIdx] = useState(0);
  const [errored, setErrored] = useState<Record<string, boolean>>({});

  if (usable.length === 0) return null;

  const safe = usable.filter((p) => !errored[p.id]);
  if (safe.length === 0) return null;

  const idx = Math.min(activeIdx, safe.length - 1);
  const active = safe[idx];
  const { label: sourceLabel, Icon: SourceIcon } = sourceMeta(active.source);
  const photoTypeLabel = active.photo_type ? PHOTO_TYPE_LABELS[active.photo_type] : null;

  return (
    <div className="px-2 pt-2 md:px-3 md:pt-3">
      <div className="relative overflow-hidden rounded-xl border border-gray-200 bg-gray-100 aspect-[4/3]">
        <Image
          key={active.id}
          src={active.public_url}
          alt={active.caption || `${sourceLabel} photo`}
          fill
          sizes="(min-width: 768px) 28rem, 100vw"
          className="object-cover"
          unoptimized
          onError={() => setErrored((prev) => ({ ...prev, [active.id]: true }))}
          priority={idx === 0}
        />

        {/* Top-left source pill */}
        <div className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur-sm">
          <SourceIcon className="w-3 h-3" />
          {sourceLabel}
          {photoTypeLabel && (
            <span className="ml-1 opacity-80">· {photoTypeLabel}</span>
          )}
        </div>

        {/* Pagination dots — only when there's more than one photo */}
        {safe.length > 1 && (
          <div className="absolute bottom-2 left-1/2 flex -translate-x-1/2 gap-1.5">
            {safe.map((p, i) => (
              <button
                key={p.id}
                onClick={() => setActiveIdx(i)}
                aria-label={`Show photo ${i + 1}`}
                className={cn(
                  "h-1.5 w-1.5 rounded-full border border-white/60 transition",
                  i === idx ? "bg-white" : "bg-white/30 hover:bg-white/60"
                )}
              />
            ))}
          </div>
        )}
      </div>

      {/* Thumbnail strip — small, only shown when 2-5 photos */}
      {safe.length > 1 && safe.length <= 5 && (
        <div className="mt-1.5 flex gap-1.5 overflow-x-auto pb-0.5">
          {safe.map((p, i) => (
            <button
              key={p.id}
              onClick={() => setActiveIdx(i)}
              className={cn(
                "relative h-12 w-16 flex-shrink-0 overflow-hidden rounded-md border transition",
                i === idx ? "border-gray-900" : "border-gray-200 opacity-70 hover:opacity-100"
              )}
            >
              <Image
                src={p.public_url}
                alt=""
                fill
                sizes="64px"
                className="object-cover"
                unoptimized
                onError={() => setErrored((prev) => ({ ...prev, [p.id]: true }))}
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

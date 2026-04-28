"use client";

import { useState } from "react";
import Image from "next/image";
import { LeadPhoto } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Camera, Instagram, Building2, MapPin, Image as ImageIcon, ExternalLink } from "lucide-react";

const SOURCE_LABELS: Record<string, { label: string; Icon: React.ComponentType<{ className?: string }> }> = {
  instagram_community_feed: { label: "Instagram", Icon: Instagram },
  instagram_analysis: { label: "Instagram", Icon: Instagram },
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

  const sourceUrl =
    typeof active.source_url === "string" && /^https?:\/\//i.test(active.source_url)
      ? active.source_url
      : null;

  const sourcePillContent = (
    <>
      <SourceIcon className="w-3 h-3" />
      {sourceLabel}
      {photoTypeLabel && (
        <span className="ml-1 opacity-80">· {photoTypeLabel}</span>
      )}
      {sourceUrl && <ExternalLink className="w-2.5 h-2.5 opacity-70" />}
    </>
  );

  return (
    <div className="group/hero relative">
      <div className="relative aspect-[16/9] overflow-hidden rounded-t-xl bg-slate-100 md:rounded-t-2xl">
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

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/50 via-black/15 to-transparent" />

        {/* Top-left source pill — links to origin page when source_url present */}
        {sourceUrl ? (
          <a
            href={sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="absolute left-2.5 top-2.5 inline-flex max-w-[calc(100%-4rem)] items-center gap-1 rounded-full border border-white/30 bg-black/55 px-2 py-1 text-[10px] font-medium text-white shadow-sm backdrop-blur-md transition-colors hover:bg-black/75"
            title={`Open source: ${sourceUrl}`}
          >
            {sourcePillContent}
          </a>
        ) : (
          <div className="absolute left-2.5 top-2.5 inline-flex max-w-[calc(100%-4rem)] items-center gap-1 rounded-full border border-white/30 bg-black/55 px-2 py-1 text-[10px] font-medium text-white shadow-sm backdrop-blur-md">
            {sourcePillContent}
          </div>
        )}

        {/* Thumbnail gallery overlays the image; fades when not hovered. */}
        {safe.length > 1 && (
          <div className="absolute bottom-2.5 left-1/2 flex max-w-[calc(100%-1.25rem)] -translate-x-1/2 items-center justify-center gap-1.5 overflow-x-auto rounded-lg bg-black/20 px-1.5 py-1 shadow-sm backdrop-blur-sm opacity-35 transition-opacity duration-200 group-hover/hero:opacity-100 focus-within:opacity-100">
            {safe.slice(0, 5).map((p, i) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setActiveIdx(i)}
                aria-label={`Show photo ${i + 1}`}
                className={cn(
                  "relative h-10 w-14 flex-shrink-0 overflow-hidden rounded-md border bg-black/20 shadow-sm transition",
                  i === idx
                    ? "border-white ring-2 ring-white/70"
                    : "border-white/45 opacity-75 hover:opacity-100"
                )}
              >
                <Image
                  src={p.public_url}
                  alt=""
                  fill
                  sizes="56px"
                  className="object-cover"
                  unoptimized
                  onError={() => setErrored((prev) => ({ ...prev, [p.id]: true }))}
                />
              </button>
            ))}
            {safe.length > 5 && (
              <span className="inline-flex h-10 flex-shrink-0 items-center rounded-md border border-white/40 bg-black/45 px-2 text-[10px] font-medium text-white shadow-sm backdrop-blur-md">
                +{safe.length - 5}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

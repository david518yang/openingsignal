"use client";

import { useState } from "react";
import { isNoLinkUrl } from "@/lib/customer-source-links";
import Image from "next/image";
import { LeadPhoto } from "@/lib/api";
import { cn } from "@/lib/utils";
import {
  Camera,
  Instagram,
  Building2,
  Globe,
  MapPin,
  Image as ImageIcon,
  Newspaper,
  ExternalLink,
  X,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  isWhatsOpeningSourceValue,
  isWhatsOpeningUrl,
} from "@/lib/whatsopening-source";

const SOURCE_LABELS: Record<string, { label: string; Icon: React.ComponentType<{ className?: string }> }> = {
  instagram_community_feed: { label: "Instagram", Icon: Instagram },
  instagram_analysis: { label: "Instagram", Icon: Instagram },
  loopnet: { label: "LoopNet", Icon: Building2 },
  "loopnet:primary_photo": { label: "LoopNet", Icon: Building2 },
  street_view: { label: "Street View", Icon: MapPin },
  yelp_listing: { label: "Yelp", Icon: ImageIcon },
  press_coverage: { label: "Press", Icon: Newspaper },
  whatnow_press: { label: "Press", Icon: Newspaper },
  media_feed: { label: "Press", Icon: Newspaper },
  web_presence: { label: "Website", Icon: Globe },
  web_research: { label: "Web", Icon: Globe },
  google_maps: { label: "Google Maps", Icon: MapPin },
  mall_tenant_directory: { label: "Mall directory", Icon: Building2 },
  manual: { label: "Photo", Icon: Camera },
};

const PHOTO_TYPE_LABELS: Record<string, string> = {
  storefront: "Storefront",
  sign: "Signage",
  coming_soon_sign: "Coming Soon Sign",
  construction: "Buildout",
  exterior: "Exterior",
  interior: "Interior",
  product: "Product",
  street_view: "Street View",
  food: "Food",
  rendering: "Rendering",
  branding: "Branding",
  floor_plan: "Floor Plan",
};

function sourceMeta(source: string): { label: string; Icon: React.ComponentType<{ className?: string }> } {
  // Press images get a host-suffixed source ("press_coverage:eater.com").
  // Match on the prefix so the label/icon resolve correctly.
  const head = source.split(":", 1)[0];

  return (
    SOURCE_LABELS[source] ??
    SOURCE_LABELS[head] ??
    { label: head.replace(/_/g, " "), Icon: Camera }
  );
}

function normalizeHttpUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();

  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);

    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }

    return trimmed;
  } catch {
    return null;
  }
}

function isInstagramPhotoSource(source: unknown): boolean {
  return (
    typeof source === "string" &&
    /\b(?:instagram|ig)\b/i.test(source.replace(/[_:.-]+/g, " "))
  );
}

function isInstagramPostUrl(value: unknown): boolean {
  const url = normalizeHttpUrl(value);

  if (!url) return false;

  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");

    return (
      host === "instagram.com" &&
      /^\/(?:p|reel|tv)\//i.test(parsed.pathname)
    );
  } catch {
    return false;
  }
}

function safeSourceUrl(photo: LeadPhoto | null | undefined): string | null {
  const url = normalizeHttpUrl(photo?.source_url);

  if (!url || isNoLinkUrl(url)) return null;

  if (isInstagramPhotoSource(photo?.source)) {
    return isInstagramPostUrl(url) ? url : null;
  }

  return url;
}

export function LeadPhotoHero({ photos }: { photos: LeadPhoto[] | null | undefined }) {
  const usable = (photos ?? []).filter((p) => Boolean(p?.public_url));
  const [activeIdx, setActiveIdx] = useState(0);
  const [errored, setErrored] = useState<Record<string, boolean>>({});
  const [modalOpen, setModalOpen] = useState(false);
  const [modalIdx, setModalIdx] = useState(0);

  if (usable.length === 0) return null;

  const safe = usable.filter((p) => !errored[p.id]);

  if (safe.length === 0) return null;

  const idx = Math.min(activeIdx, safe.length - 1);
  const active = safe[idx];
  const { label: sourceLabel, Icon: SourceIcon } = sourceMeta(active.source);
  const photoTypeLabel = active.photo_type ? PHOTO_TYPE_LABELS[active.photo_type] : null;

  const hideWhatsOpeningSource =
    isWhatsOpeningSourceValue(active.source) || isWhatsOpeningUrl(active.source_url);

  const sourceUrl = hideWhatsOpeningSource ? null : safeSourceUrl(active);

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

  const openModalAt = (i: number) => {
    setModalIdx(i);
    setModalOpen(true);
  };

  const modalActive = safe[Math.min(modalIdx, safe.length - 1)];

  const hideModalWhatsOpeningSource =
    isWhatsOpeningSourceValue(modalActive?.source) ||
    isWhatsOpeningUrl(modalActive?.source_url);

  const modalSourceUrl = hideModalWhatsOpeningSource
    ? null
    : safeSourceUrl(modalActive);

  return (
    <>
      <div className="group/hero relative">
        {/* Compact letterboxed hero — natural aspect preserved via object-contain
            so the image is never cropped. Click to expand into modal. */}
        <button
          type="button"
          onClick={() => openModalAt(idx)}
          aria-label="Expand photo"
          className="relative block w-full aspect-[16/9] overflow-hidden rounded-t-xl bg-slate-900 md:rounded-t-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-300"
        >
          {/* Blurred backdrop fills letterbox area with the same image. */}
          <Image
            key={`bg-${active.id}`}
            src={active.public_url}
            alt=""
            fill
            sizes="(min-width: 768px) 28rem, 100vw"
            className="object-cover scale-110 blur-2xl opacity-60"
            unoptimized
            aria-hidden
          />
          <Image
            key={active.id}
            src={active.public_url}
            alt={active.caption || (hideWhatsOpeningSource ? "Lead photo" : `${sourceLabel} photo`)}
            fill
            sizes="(min-width: 768px) 28rem, 100vw"
            className="object-contain"
            unoptimized
            onError={() => setErrored((prev) => ({ ...prev, [active.id]: true }))}
            priority={idx === 0}
          />

          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/45 via-black/10 to-transparent" />
        </button>

        {/* Top-left source pill — links to origin page when source_url present.
            Sits over the hero button via z-index so the click hits the link, not the modal. */}
        {!hideWhatsOpeningSource && (sourceUrl ? (
          <a
            href={sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="absolute left-2.5 top-2.5 z-10 inline-flex max-w-[calc(100%-4rem)] items-center gap-1 rounded-full border border-white/30 bg-black/55 px-2 py-1 text-[10px] font-medium text-white shadow-sm backdrop-blur-md transition-colors hover:bg-black/75"
            title={`Open source: ${sourceUrl}`}
          >
            {sourcePillContent}
          </a>
        ) : (
          <div className="absolute left-2.5 top-2.5 z-10 inline-flex max-w-[calc(100%-4rem)] items-center gap-1 rounded-full border border-white/30 bg-black/55 px-2 py-1 text-[10px] font-medium text-white shadow-sm backdrop-blur-md">
            {sourcePillContent}
          </div>
        ))}

        {/* Thumbnail gallery overlays the image; fades when not hovered. */}
        {safe.length > 1 && (
          <div className="absolute bottom-2.5 left-1/2 z-10 flex max-w-[calc(100%-1.25rem)] -translate-x-1/2 items-center justify-center gap-1.5 overflow-x-auto rounded-lg bg-black/20 px-1.5 py-1 shadow-sm backdrop-blur-sm opacity-35 transition-opacity duration-200 group-hover/hero:opacity-100 focus-within:opacity-100">
            {safe.slice(0, 5).map((p, i) => (
              <button
                key={p.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveIdx(i);
                }}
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

      {/* Full-size modal — opens on hero click. Image is shown at natural aspect.
          [&>button.absolute]:hidden suppresses Dialog's built-in close X (it
          sits in light text and is invisible on the black backdrop). We render
          our own visible close button below. */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent
          className="w-[96vw] max-w-5xl border-none bg-black/95 p-0 sm:rounded-2xl [&>button.absolute]:hidden"
        >
          <DialogTitle className="sr-only">
            {modalActive?.caption || "Lead photo"}
          </DialogTitle>
          {modalActive && (
            <div className="relative flex h-[90vh] flex-col">
              <div className="relative flex-1 min-h-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={modalActive.public_url}
                  alt={modalActive.caption || (hideModalWhatsOpeningSource ? "Lead photo" : `${sourceMeta(modalActive.source).label} photo`)}
                  className="absolute inset-0 m-auto max-h-full max-w-full object-contain"
                />

                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="Close"
                  className="absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white ring-1 ring-white/20 backdrop-blur hover:bg-black/80"
                >
                  <X className="h-5 w-5" />
                </button>

                {safe.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setModalIdx((i) => (i - 1 + safe.length) % safe.length)
                      }
                      aria-label="Previous photo"
                      className="absolute left-3 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white ring-1 ring-white/20 backdrop-blur hover:bg-black/80"
                    >
                      <ChevronLeft className="h-6 w-6" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setModalIdx((i) => (i + 1) % safe.length)}
                      aria-label="Next photo"
                      className="absolute right-3 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white ring-1 ring-white/20 backdrop-blur hover:bg-black/80"
                    >
                      <ChevronRight className="h-6 w-6" />
                    </button>
                  </>
                )}
              </div>

              {(modalActive.caption || modalSourceUrl) && (
                <div className="flex items-center justify-between gap-3 px-4 py-3 text-xs text-white/85">
                  <span className="line-clamp-2 flex-1">
                    {modalActive.caption || ""}
                  </span>
                  {modalSourceUrl && (
                    <a
                      href={modalSourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex flex-shrink-0 items-center gap-1 rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[11px] font-medium hover:bg-white/20"
                    >
                      Open source
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              )}

              {safe.length > 1 && (
                <div className="flex items-center justify-center gap-1.5 px-4 pb-3">
                  {safe.map((p, i) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setModalIdx(i)}
                      aria-label={`Show photo ${i + 1}`}
                      className={cn(
                        "h-1.5 rounded-full transition",
                        i === Math.min(modalIdx, safe.length - 1)
                          ? "w-6 bg-white"
                          : "w-1.5 bg-white/40 hover:bg-white/70"
                      )}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

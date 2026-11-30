"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { MapLeadCard, type LeadCard } from "./MapSignalCard";
import { showcaseLeads } from "./showcaseLeads";

/*
 * The hero background is a recorded loop of the old Mapbox hero (no lead
 * card), so the landing page loads no Mapbox JS, tiles, or token. The lead
 * card stays live HTML on top of the video.
 *
 * Both loops (desktop 1600x900, mobile 600x1000, 60 fps) are rendered frame
 * by frame on one timeline. The camera pans at 3.0, 7.5, 12.0, 16.5 and
 * 21.0 s, and each pan lasts 1.5 s. Each lead's card shows while the camera
 * rests on it. Re-render the video if a showcase lead moves; text changes
 * need no video.
 */
const VIDEO_VERSION = "v2";

const CARD_SCHEDULE: Array<{ leadId: string; from: number; to: number }> = [
  { leadId: "porta-via-canon", from: 0, to: 2.9 },
  { leadId: "lighthouse-huntington", from: 4.4, to: 7.4 },
  { leadId: "jimmy-bs-san-clemente", from: 8.9, to: 11.9 },
  { leadId: "schlap-muan-monrovia", from: 13.4, to: 16.4 },
  { leadId: "mee-greet-overland", from: 17.9, to: 20.9 },
  { leadId: "porta-via-canon", from: 22.4, to: 22.5 },
];

const MOBILE_QUERY = "(max-width: 639px)";
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

const cards = new Map<string, LeadCard>(
  showcaseLeads.map((lead) => [
    lead.id,
    {
      id: lead.id,
      restaurantName: lead.shortName,
      ownerName: lead.contactName,
      ownerPhone: lead.mapPhone,
      neighborhood: lead.neighborhood,
      status: lead.status,
      sources: lead.sources,
      estimatedOpening: lead.openingWindow,
      coordinates: lead.coordinates,
    },
  ]),
);

function cardAt(seconds: number): number {
  return CARD_SCHEDULE.findIndex(
    (slot) => seconds >= slot.from && seconds < slot.to,
  );
}

export function HeroMapVideo() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [slot, setSlot] = useState(0);

  useEffect(() => {
    const video = videoRef.current;

    if (!video) return;

    if (window.matchMedia(REDUCED_MOTION_QUERY).matches) return;

    const variant = window.matchMedia(MOBILE_QUERY).matches
      ? "mobile"
      : "desktop";

    video.src = `/videos/hero-map-${variant}-${VIDEO_VERSION}.mp4`;

    let frame = 0;

    const tick = () => {
      setSlot(cardAt(video.currentTime));
      frame = video.paused ? 0 : window.requestAnimationFrame(tick);
    };

    const onPlay = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(tick);
    };

    video.addEventListener("play", onPlay);

    // Pause off screen so the decoder and the card loop stop.
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) {
        video.play().catch(() => undefined);
      } else {
        video.pause();
      }
    });

    observer.observe(video);

    return () => {
      observer.disconnect();
      video.removeEventListener("play", onPlay);
      window.cancelAnimationFrame(frame);
    };
  }, []);

  const slotInfo = slot >= 0 ? CARD_SCHEDULE[slot] : undefined;
  const lead = slotInfo ? cards.get(slotInfo.leadId) : undefined;

  return (
    <div className="absolute inset-0 overflow-hidden" aria-hidden="true">
      <picture>
        <source
          media={MOBILE_QUERY}
          srcSet={`/videos/hero-map-mobile-${VIDEO_VERSION}.webp`}
        />
        {/* eslint-disable-next-line @next/next/no-img-element -- art-directed poster for the video */}
        <img
          src={`/videos/hero-map-desktop-${VIDEO_VERSION}.webp`}
          alt=""
          // The poster is the mobile LCP element. React 18 only passes the
          // lowercase attribute through (camelCase fetchPriority warns).
          {...{ fetchpriority: "high" }}
          className="absolute inset-0 h-full w-full object-cover"
        />
      </picture>
      <video
        ref={videoRef}
        muted
        loop
        playsInline
        preload="auto"
        disablePictureInPicture
        className="absolute inset-0 h-full w-full object-cover"
      />
      {/* The focused pin sits at a fixed share of the frame height in both
          loops (object-cover only crops the sides at every hero size). */}
      <div className="pointer-events-none absolute left-1/2 top-[96.4%] sm:top-[95.6%]">
        <div className="absolute bottom-[20px] left-0 -translate-x-1/2">
          <AnimatePresence mode="wait">
            {lead ? <MapLeadCard key={lead.id} lead={lead} /> : null}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

export default HeroMapVideo;

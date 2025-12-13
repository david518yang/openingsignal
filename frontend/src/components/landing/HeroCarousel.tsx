"use client";

import { useMemo } from "react";
import Image from "next/image";

export function HeroCarousel() {
  const logos = useMemo<Array<{ name: string; src: string }>>(
    () => [
      { name: "Toast", src: "/logos/toast.png" },
      { name: "Square", src: "/logos/square.png" },
      { name: "Clover", src: "/logos/clover.png" },
    ],
    []
  );

  return (
    <div className="relative">
      <p className="mb-3 text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
        Trusted by reps at
      </p>

      {/* Constrain viewport so only ~3 logos show */}
      <div className="relative mx-auto w-full max-w-[420px] overflow-hidden">
        <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-12 bg-gradient-to-r from-[#d4d7dd] to-transparent" />
        <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-12 bg-gradient-to-l from-[#d4d7dd] to-transparent" />

        <div className="animate-os-marquee flex w-max will-change-transform">
          <div className="flex gap-3 pr-3">
            {logos.map((logo) => (
              <div key={logo.name} className="shrink-0">
                <div className="flex h-10 w-[132px] items-center justify-center">
                  <Image
                    src={logo.src}
                    alt={logo.name}
                    width={120}
                    height={32}
                    className="h-6 w-auto object-contain opacity-90"
                    priority
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Second copy for seamless loop */}
          <div className="flex gap-3 pr-3" aria-hidden="true">
            {logos.map((logo) => (
              <div key={`${logo.name}-dup`} className="shrink-0">
                <div className="flex h-10 w-[132px] items-center justify-center">
                  <Image
                    src={logo.src}
                    alt=""
                    width={120}
                    height={32}
                    className="h-6 w-auto object-contain opacity-90"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default HeroCarousel;

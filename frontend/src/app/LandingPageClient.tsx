"use client";

import Footer from "@/components/landing/Footer";
import Header from "@/components/landing/Header";
import { HeroMapPoster } from "@/components/landing/HeroMapPoster";
import TextPrism from "@/components/landing/TextPrism";
import WhatItDoesSection from "@/components/landing/WhatItDoesSection";
import { Button } from "@/components/ui/button";
import { CALENDLY_DEMO_URL } from "@/lib/demo-links";
import { captureWarmLeadEvent } from "@/lib/marketing-capture";
import { trackEvent } from "@/lib/mixpanel";
import { getSupabaseClient } from "@/lib/supabase-client";
import {
  ArrowRight,
  Brain,
  Calendar,
  ClipboardCheck,
  FileText,
  PhoneCall,
  Radio,
} from "lucide-react";
import type { Session } from "@supabase/supabase-js";
import dynamic from "next/dynamic";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  startTransition,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

const HeroMap = dynamic(
  () => import("@/components/landing/HeroMap").then((mod) => mod.HeroMap),
  {
    ssr: false,
    loading: () => null,
  },
);

type HeroMapLoadState =
  | { phase: "poster" }
  | { phase: "loading" }
  | { phase: "live" };

// Heights are normalized by visual area so wide wordmarks do not dwarf compact ones.
const customerLogos = [
  {
    alt: "Sysco",
    className: "h-[21px] sm:h-[30px]",
    height: 96,
    src: "/logos/sysco.png",
    width: 248,
  },
  {
    alt: "Toast",
    className: "h-[17px] sm:h-[24px]",
    height: 318,
    src: "/logos/toast.png",
    width: 1200,
  },
  {
    alt: "DoorDash",
    className: "h-[13px] sm:h-[18px]",
    height: 225,
    src: "/logos/doordash.png",
    width: 1920,
  },
  {
    // Stacked mark + wordmark, so it is sized on the tall side of the strip:
    // matching the horizontal wordmarks' height would shrink its type to
    // nothing.
    alt: "Shamrock Foods",
    className: "h-[24px] sm:h-[32px]",
    height: 973,
    src: "/logos/shamrock.png",
    width: 1316,
  },
  {
    alt: "Shift4",
    className: "h-[17px] sm:h-[24px]",
    height: 87,
    src: "/logos/shift4.png",
    width: 407,
  },
  {
    alt: "Square",
    className: "h-[16px] sm:h-[23px]",
    height: 640,
    src: "/logos/square.png",
    width: 2560,
  },
  {
    alt: "Paychex",
    className: "h-[14px] sm:h-[19px]",
    height: 636,
    src: "/logos/paychex.png",
    width: 3840,
  },
  {
    alt: "Global Payments",
    className: "h-[13px] sm:h-[18px]",
    height: 140,
    src: "/logos/global-payments.png",
    width: 960,
  },
];

// Marquee speed. `HOVER_RATE` is a playback-rate multiplier, not a duration:
// see the effect below for why the two cannot be swapped.
const LOGO_MARQUEE_DURATION_MS = 22_000;
const LOGO_MARQUEE_HOVER_RATE = 0.25;
const LOGO_MARQUEE_RAMP_MS = 420;

/**
 * Drives the marquee through the Web Animations API instead of a CSS
 * `animation`, purely so hovering can slow it down smoothly.
 *
 * A CSS animation's position is `(elapsed % duration) / duration`, so raising
 * `animation-duration` on :hover re-divides the *same* elapsed time by a bigger
 * number and the track teleports backwards mid-scroll. `playbackRate` changes
 * the rate from wherever the animation currently is, so the strip eases into
 * slow motion and back with no jump.
 *
 * Returns refs for the hover surface and the animated track.
 */
function useLogoMarquee() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    const track = trackRef.current;
    if (!container || !track) return;

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reduceMotion || typeof track.animate !== "function") return;

    const animation = track.animate(
      [
        { transform: "translate3d(0, 0, 0)" },
        { transform: "translate3d(-50%, 0, 0)" },
      ],
      {
        duration: LOGO_MARQUEE_DURATION_MS,
        easing: "linear",
        iterations: Infinity,
      },
    );

    let frame = 0;
    let rampStart = 0;
    let rampFrom = 1;
    let rampTo = 1;

    const step = (now: number) => {
      const progress = Math.min(1, (now - rampStart) / LOGO_MARQUEE_RAMP_MS);
      // easeOutCubic: most of the speed change lands early, so the strip reads
      // as "catching itself" rather than gliding to a stop.
      const eased = 1 - (1 - progress) ** 3;
      animation.updatePlaybackRate(rampFrom + (rampTo - rampFrom) * eased);
      frame = progress < 1 ? requestAnimationFrame(step) : 0;
    };

    const rampTo_ = (target: number) => {
      if (frame) cancelAnimationFrame(frame);
      rampFrom = animation.playbackRate;
      rampTo = target;
      rampStart = performance.now();
      frame = requestAnimationFrame(step);
    };

    const slow = () => rampTo_(LOGO_MARQUEE_HOVER_RATE);
    const restore = () => rampTo_(1);

    // pointerenter/leave rather than mouseover: no re-fire as the pointer
    // crosses the gaps between logos, and touch taps do not stick the strip
    // in slow motion.
    container.addEventListener("pointerenter", slow);
    container.addEventListener("pointerleave", restore);
    container.addEventListener("focusin", slow);
    container.addEventListener("focusout", restore);

    return () => {
      if (frame) cancelAnimationFrame(frame);
      container.removeEventListener("pointerenter", slow);
      container.removeEventListener("pointerleave", restore);
      container.removeEventListener("focusin", slow);
      container.removeEventListener("focusout", restore);
      animation.cancel();
    };
  }, []);

  return { containerRef, trackRef };
}

function CustomerLogoStrip() {
  // Duplicated so the marquee (-50% keyframe) loops seamlessly.
  const carouselLogos = [...customerLogos, ...customerLogos];
  const { containerRef, trackRef } = useLogoMarquee();

  return (
    // Sits inside the hero card now, so it needs its own rule to separate it
    // from the CTAs rather than floating free under the card.
    <div className="mx-auto mt-6 flex w-full max-w-[30rem] flex-col items-center gap-2.5 border-t border-[#e6ded1] pt-5 sm:mt-7 sm:max-w-[35rem] sm:gap-3 sm:pt-6">
      <p className="text-[10px] font-semibold uppercase tracking-normal text-[#756f63] sm:text-[11px]">
        Built for teams selling into restaurants
      </p>
      <div
        className="logo-carousel relative w-full overflow-hidden py-1"
        ref={containerRef}
      >
        <div
          className="logo-carousel-track flex w-max items-center"
          ref={trackRef}
        >
          {carouselLogos.map((logo, index) => (
            // The spacing is a trailing margin, not a flex `gap`: `gap` is only
            // applied *between* items, so half a gap goes missing at the wrap
            // point and translating -50% lands slightly off, hitching once per
            // loop. A uniform right margin makes each half exactly 50%.
            <div
              className="mr-6 flex min-w-[4.75rem] shrink-0 items-center justify-center opacity-90 transition-opacity duration-200 hover:opacity-100 sm:mr-8 sm:min-w-[5.7rem]"
              key={`${logo.alt}-${index}`}
            >
              <Image
                alt={index >= customerLogos.length ? "" : logo.alt}
                aria-hidden={index >= customerLogos.length ? true : undefined}
                className={`${logo.className} w-auto object-contain`}
                height={logo.height}
                src={logo.src}
                width={logo.width}
                // Displayed ~14-30px tall (max ~125px wide). Without `sizes`,
                // next/image serves variants sized to the source width (up to
                // 3840px), bloating transfer + decode. Cap the served variant.
                sizes="(min-width: 640px) 128px, 96px"
              />
            </div>
          ))}
        </div>
        <style jsx>{`
          .logo-carousel {
            mask-image: linear-gradient(
              90deg,
              transparent,
              black 16%,
              black 84%,
              transparent
            );
          }

          /* The scroll itself is driven from useLogoMarquee (Web Animations
             API) so hover can ease the playback rate down without the track
             jumping. Nothing to declare here but the paint hint. */
          .logo-carousel-track {
            will-change: transform;
          }
        `}</style>
      </div>
    </div>
  );
}

const heroSignalFlow = [
  { color: "text-[#315748]", label: "Early filings", Icon: FileText },
  { color: "text-[#2f526f]", label: "LLM analysis", Icon: Brain },
  { color: "text-[#66507c]", label: "Contact data", Icon: PhoneCall },
  { color: "text-[#127650]", label: "Sales ready lead", Icon: ClipboardCheck },
];

function HeroSignalFlow() {
  return (
    // inline-flex, not w-full: the pill hugs its contents so the card's
    // items-center genuinely centres it. A full-width flex box with a
    // max-width leaves the pill hanging off-centre inside its own track.
    <div
      className="mt-3.5 inline-flex max-w-full items-center rounded-full border border-[#e1d8ca] bg-[#fffaf1]/82 px-2.5 py-1.5 text-[#3c463e] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_10px_24px_rgba(36,42,38,0.04)] sm:mt-4 sm:px-3"
      aria-label="Early filings flow into LLM analysis, contact data, and a sales ready lead"
      role="img"
    >
      {heroSignalFlow.map((item, index) => (
        <div className="flex items-center" key={item.label}>
          {/* Icons and arrows share one size so the row reads as an even
              cadence: label, connector, label. */}
          <span className="flex items-center gap-1.5 whitespace-nowrap px-1 text-[0.7rem] font-semibold leading-none text-[#39443c] sm:px-1.5 sm:text-[0.75rem]">
            <item.Icon
              className={`h-3.5 w-3.5 shrink-0 ${item.color}`}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">{item.label}</span>
          </span>
          {index < heroSignalFlow.length - 1 ? (
            <ArrowRight
              className="h-3.5 w-3.5 shrink-0 text-[#b8afa1]"
              aria-hidden="true"
            />
          ) : null}
        </div>
      ))}
    </div>
  );
}

function OpeningSignalHeroWordmark() {
  return (
    <span className="inline-flex items-center gap-[0.17em] leading-none text-[#17211c]">
      <svg
        aria-hidden="true"
        className="h-[0.88em] w-[0.88em] shrink-0 translate-y-[0.01em]"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2.15"
        viewBox="0 0 24 24"
      >
        <path d="M19.07 4.93A10 10 0 0 0 6.99 3.34" />
        <path d="M4 6h.01" />
        <path d="M2.29 9.62A10 10 0 1 0 21.31 8.35" />
        <path d="M16.24 7.76A6 6 0 1 0 8.23 16.67" />
        <path d="M12 18h.01" />
        <path d="M17.99 11.66A6 6 0 0 1 15.77 16.67" />
        <circle cx="12" cy="12" r="2" />
        <path d="m13.41 10.59 5.66-5.66" />
      </svg>
      <span>OpeningSignal</span>
    </span>
  );
}

function LiveCoverageBanner() {
  return (
    <div className="fixed inset-x-0 top-0 z-[60] border-b border-[#ddd6ca] bg-[#f8f4ed]/96 text-[#3a403a] backdrop-blur">
      <div className="mx-auto flex min-h-8 max-w-[1180px] items-center justify-center px-4 py-1.5 text-center sm:px-6 lg:px-10 xl:px-0">
        <p className="flex min-w-0 items-center justify-center gap-2 text-[0.75rem] font-medium leading-snug sm:text-[0.82rem]">
          <Radio
            className="h-3.5 w-3.5 shrink-0 text-[#5d6470]"
            aria-hidden="true"
          />
          <span className="min-w-0">
            <span className="font-semibold text-[#1d2520]">
              Pre open + newly opened:
            </span>{" "}
            <span className="sm:hidden">LA, OC, SD, SF + more</span>
            <span className="hidden sm:inline">
              LA, OC, SD, SF, SJ, Chicago, NYC
            </span>
          </span>
        </p>
      </div>
    </div>
  );
}

export default function LandingPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [heroMapLoadState, setHeroMapLoadState] = useState<HeroMapLoadState>({
    phase: "poster",
  });
  const [leadMaxPhraseWidth, setLeadMaxPhraseWidth] = useState(0);
  const [leadLineScale, setLeadLineScale] = useState(1);
  const heroHeadlineRef = useRef<HTMLHeadingElement | null>(null);
  const heroFindRef = useRef<HTMLSpanElement | null>(null);
  const heroLeadLineRef = useRef<HTMLSpanElement | null>(null);
  const router = useRouter();
  const handleHeroMapReady = useCallback(() => {
    setHeroMapLoadState({ phase: "live" });
  }, []);

  useEffect(() => {
    // If Supabase redirects back to "/" with a PKCE code, forward to our callback route.
    // This keeps the auth flow consistent and avoids getting stuck on the landing page.
    const params = new URLSearchParams(window.location.search);
    if (params.get("code") && window.location.pathname === "/") {
      router.replace(`/auth/callback?${params.toString()}`);
      return;
    }

    const supabase = getSupabaseClient();
    if (!supabase) {
      setSession(null);
      return;
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, [router]);

  useEffect(() => {
    if (heroMapLoadState.phase !== "poster") return;

    const passiveIntentEvents = [
      "pointerdown",
      "touchstart",
      "wheel",
      "scroll",
    ] satisfies Array<keyof WindowEventMap>;
    const passiveOptions: AddEventListenerOptions = {
      once: true,
      passive: true,
    };
    const keyOptions: AddEventListenerOptions = { once: true };
    const idleWindow: Window & {
      cancelIdleCallback?: (handle: number) => void;
      requestIdleCallback?: (callback: () => void) => number;
    } = window;
    let idleCallbackId: number | null = null;
    let autoStartTimerId: number | null = null;
    let hasStarted = false;

    const cleanUp = () => {
      passiveIntentEvents.forEach((eventName) => {
        window.removeEventListener(eventName, startHeroMap);
      });
      window.removeEventListener("keydown", startHeroMap);

      if (idleCallbackId !== null) {
        idleWindow.cancelIdleCallback?.(idleCallbackId);
        idleCallbackId = null;
      }
      if (autoStartTimerId !== null) {
        window.clearTimeout(autoStartTimerId);
        autoStartTimerId = null;
      }
    };

    function startHeroMap() {
      if (hasStarted) return;
      hasStarted = true;
      cleanUp();
      startTransition(() => {
        setHeroMapLoadState({ phase: "loading" });
      });
    }

    passiveIntentEvents.forEach((eventName) => {
      window.addEventListener(eventName, startHeroMap, passiveOptions);
    });
    window.addEventListener("keydown", startHeroMap, keyOptions);

    if (
      typeof idleWindow.requestIdleCallback === "function" &&
      typeof idleWindow.cancelIdleCallback === "function"
    ) {
      idleCallbackId = idleWindow.requestIdleCallback(() => {
        idleCallbackId = null;
        autoStartTimerId = window.setTimeout(startHeroMap, 10_000);
      });
    } else {
      autoStartTimerId = window.setTimeout(startHeroMap, 10_000);
    }

    return cleanUp;
  }, [heroMapLoadState.phase]);

  useEffect(() => {
    const updateLeadLineScale = () => {
      const headline = heroHeadlineRef.current;
      const findLabel = heroFindRef.current;
      const line = heroLeadLineRef.current;

      if (!headline || !findLabel || !line || !leadMaxPhraseWidth) {
        setLeadLineScale(1);
        return;
      }

      if (window.matchMedia("(min-width: 1024px)").matches) {
        setLeadLineScale(1);
        return;
      }

      // offsetWidth, not getBoundingClientRect: the "Find" label and the line
      // both live *inside* the element this scale is applied to, so rect
      // widths come back already scaled and feed the result back into itself.
      // offsetWidth is the untransformed layout width.
      const columnGap = parseFloat(getComputedStyle(line).columnGap) || 0;
      const availableWidth = headline.clientWidth - 8;
      // leadMaxPhraseWidth is the widest phrase in the rotation, so the scale
      // is solved once for the worst case and holds for every phrase.
      const requiredWidth =
        findLabel.offsetWidth + columnGap + leadMaxPhraseWidth;
      // Floor only guards against a bad measurement collapsing the headline;
      // it must stay below any scale a real phrase needs, or the widest phrase
      // clips regardless (the card is overflow-hidden).
      const nextScale =
        requiredWidth > availableWidth
          ? Math.max(0.5, availableWidth / requiredWidth)
          : 1;

      setLeadLineScale((current) =>
        Math.abs(current - nextScale) > 0.01 ? nextScale : current,
      );
    };

    updateLeadLineScale();
    window.addEventListener("resize", updateLeadLineScale);
    document.fonts?.ready.then(updateLeadLineScale).catch(() => undefined);

    return () => window.removeEventListener("resize", updateLeadLineScale);
  }, [leadMaxPhraseWidth]);

  return (
    <div
      id="landing-page"
      className="relative flex min-h-screen flex-col overflow-x-hidden bg-[#f6f1e9] text-[#18211c]"
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[46rem] bg-[linear-gradient(180deg,#fbf8f2_0%,#f6f1e9_62%,rgba(246,241,233,0)_100%)]" />
      <LiveCoverageBanner />
      <Header session={session} hasBanner hideMobileBrandUntilHeroPast />

      <main
        className="relative z-10 flex-1 pt-[6.65rem] lg:pt-[7.25rem]"
        role="main"
      >
        <section className="w-full px-3 pb-8 sm:px-6 sm:pb-12 lg:px-10 xl:px-14">
          {/* Aspect ratio drives the height so the map frame keeps the same
              proportions at every width; min-h is only a floor for short
              viewports and max-h stops it running away on ultrawide. */}
          <div className="relative mx-auto aspect-[3/5] min-h-[34rem] w-full max-w-[1240px] overflow-hidden rounded-[1.55rem] border border-[#ded7ca] bg-[#eef3ed] shadow-[0_20px_56px_rgba(36,42,38,0.12)] sm:aspect-square sm:min-h-[34rem] lg:aspect-[16/9] lg:max-h-[48rem] lg:min-h-[32rem] lg:rounded-[2.35rem] lg:shadow-[0_26px_76px_rgba(36,42,38,0.14)]">
            <div className="absolute inset-0 isolate">
              <div
                className={`pointer-events-none absolute inset-0 transition-opacity duration-300 ${
                  heroMapLoadState.phase === "live"
                    ? "opacity-0"
                    : "opacity-100"
                }`}
              >
                <HeroMapPoster />
              </div>
              {heroMapLoadState.phase !== "poster" ? (
                <div
                  className={`absolute inset-0 z-[1] transition-opacity duration-300 ${
                    heroMapLoadState.phase === "live"
                      ? "opacity-100"
                      : "opacity-0"
                  }`}
                >
                  <HeroMap
                    onReady={handleHeroMapReady}
                    variant="background"
                  />
                </div>
              ) : null}
            </div>
            <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(246,241,233,0.12),rgba(246,241,233,0.28)_50%,rgba(246,241,233,0.34))]" />
            {/* inset-0 rather than repeated min-heights: the overlay tracks the
                shell's aspect ratio automatically. The card is nudged up by a
                share of its own height (not a fixed rem) so the offset stays
                proportional, leaving the lower band clear for the floating
                signal card HeroMap pans into view. */}
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center px-3 py-6 sm:px-6 lg:px-8">
              <div className="relative isolate mx-auto flex w-full max-w-[34rem] -translate-y-[9%] flex-col items-center overflow-hidden rounded-[1.45rem] border border-[#e2d8ca]/80 bg-[#fffdf8]/86 px-4 py-5 text-center shadow-[0_18px_46px_rgba(36,42,38,0.11)] backdrop-blur-xl sm:max-w-[44rem] sm:-translate-y-[6%] sm:px-6 sm:py-7 lg:max-w-[68rem] lg:-translate-y-[8%] lg:rounded-[1.8rem] lg:border-[#e2d8ca] lg:bg-[#fffdf8]/92 lg:px-8 lg:py-8 lg:shadow-[0_22px_70px_rgba(36,42,38,0.16)] lg:backdrop-blur-2xl">
                <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(circle_at_50%_102%,rgba(16,185,129,0.13),transparent_52%)]" />
                <h1
                  ref={heroHeadlineRef}
                  aria-label="Find pre open and newly opened restaurant leads on OpeningSignal"
                  className="w-full max-w-full text-[1.56rem] font-semibold leading-[1.02] tracking-normal text-[#17211c] min-[390px]:text-[1.66rem] min-[430px]:text-[1.76rem] lg:max-w-[66rem] lg:text-[3.48rem] lg:leading-[1.04] xl:text-[3.66rem]"
                >
                  {/* flex + justify-center, not text-center: once the line is
                      wider than the headline (the widest phrase on a phone),
                      text-align pins the overflowing box to the left edge, so
                      scaling it around its own center leaves the result sitting
                      right of the card's center. A centered flex item overflows
                      both edges evenly, which keeps the scaled line centered. */}
                  <span className="flex w-full justify-center">
                    <span
                      data-lead-line
                      ref={heroLeadLineRef}
                      className="grid shrink-0 grid-cols-[max-content_max-content] items-baseline gap-x-[0.22em] whitespace-nowrap transition-transform duration-300 ease-out lg:gap-x-[0.24em]"
                      style={{
                        transform: `scale(${leadLineScale})`,
                        transformOrigin: "center bottom",
                      }}
                    >
                      <span ref={heroFindRef} className="justify-self-end">
                        Find
                      </span>
                      <TextPrism
                        align="left"
                        className="w-[19.1ch] justify-self-start text-[#17211c]"
                        onMaxFaceWidthChange={setLeadMaxPhraseWidth}
                      />
                    </span>
                  </span>
                  <span className="mt-2.5 flex h-[1.08em] w-full items-center justify-center gap-x-[0.24em] whitespace-nowrap text-[0.94em] leading-none text-[#3f4841] lg:mt-1.5 lg:text-[0.82em]">
                    <span className="leading-none">on</span>
                    <OpeningSignalHeroWordmark />
                  </span>
                </h1>
                {/* Shown from the smallest width up so phone and desktop tell
                    the same story; the chip itself already drops its labels to
                    icons on narrow screens. */}
                <HeroSignalFlow />
                <div className="mt-5 flex w-full max-w-[44rem] flex-col items-center gap-4 lg:mt-6 lg:flex-row lg:justify-between lg:gap-6">
                  <p className="max-w-[27rem] text-center text-[0.9rem] leading-[1.45] text-[#4e584f] sm:text-[0.95rem] lg:text-left lg:text-[1.01rem]">
                    Monitor permits, licenses, social signals, and enriched
                    contacts for pre open and newly opened restaurants.
                  </p>
                  <div className="flex w-full flex-row justify-center gap-2 lg:w-auto lg:gap-3">
                    <Button
                      asChild
                      className="group inline-flex h-auto min-w-0 flex-1 items-center justify-center gap-1.5 rounded-[0.86rem] bg-[#047857] px-3 py-2.5 text-[0.82rem] font-semibold text-white shadow-[0_16px_26px_rgba(4,120,87,0.26)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#065f46] hover:shadow-[0_20px_32px_rgba(4,120,87,0.3)] active:translate-y-0 active:scale-[0.98] lg:w-auto lg:min-w-[9.5rem] lg:flex-none lg:gap-2 lg:px-5 lg:py-3 lg:text-[0.94rem]"
                    >
                      <a
                        href={CALENDLY_DEMO_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => {
                          trackEvent("CTA Clicked", {
                            cta_text: "Book a Demo",
                            cta_location: "hero",
                          });
                          if (session?.user?.email) {
                            captureWarmLeadEvent({
                              eventType: "demo.intent",
                              source: "hero",
                              email: session.user.email,
                              intent: "demo",
                            });
                          }
                        }}
                      >
                        <Calendar size={16} />
                        Book a Demo
                      </a>
                    </Button>
                  </div>
                </div>
                <CustomerLogoStrip />
              </div>
            </div>
          </div>
        </section>

        <WhatItDoesSection />
        <section className="px-4 py-14 sm:px-6 sm:py-16 lg:px-10 xl:px-14">
          <div className="mx-auto flex max-w-4xl flex-col items-center gap-6 overflow-hidden rounded-[1.35rem] border border-[#ded7ca] bg-[#fffdf8] px-5 py-8 text-center text-[#17211c] shadow-[0_24px_70px_rgba(36,42,38,0.08)] sm:px-8 sm:py-10">
            <h2 className="max-w-3xl text-2xl font-semibold leading-tight tracking-normal sm:text-4xl">
              Turn early restaurant activity into sales opportunities that did
              not exist in your pipeline before.
            </h2>
            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
              <Button
                asChild
                className="group inline-flex h-auto w-full items-center justify-center gap-2 rounded-[0.9rem] bg-[#047857] px-6 py-3 text-sm font-semibold text-white shadow-[0_16px_26px_rgba(4,120,87,0.26)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#065f46] sm:w-auto"
              >
                <a
                  href={CALENDLY_DEMO_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    trackEvent("CTA Clicked", {
                      cta_text: "Book a Demo",
                      cta_location: "final",
                    });
                    if (session?.user?.email) {
                      captureWarmLeadEvent({
                        eventType: "demo.intent",
                        source: "final_cta",
                        email: session.user.email,
                        intent: "demo",
                      });
                    }
                  }}
                >
                  <Calendar size={16} />
                  Book a Demo
                </a>
              </Button>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}

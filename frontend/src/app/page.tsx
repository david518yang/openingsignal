"use client";

import Footer from "@/components/landing/Footer";
import Header from "@/components/landing/Header";
import TextPrism from "@/components/landing/TextPrism";
import WhatItDoesSection from "@/components/landing/WhatItDoesSection";
import { Button } from "@/components/ui/button";
import { useMobile } from "@/hooks/useMobile";
import { trackEvent } from "@/lib/mixpanel";
import { getSupabaseClient } from "@/lib/supabase-client";
import {
  ArrowRight,
  ArrowUpRight,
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

// Heights are normalized by visual area (height ∝ 1/sqrt(aspect ratio) of the
// image content) so wide wordmarks don't dwarf compact ones.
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
    alt: "SpotOn",
    className: "h-[18px] sm:h-[26px]",
    height: 378,
    src: "/logos/spoton.png",
    width: 1279,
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

function CustomerLogoStrip() {
  const carouselLogos = [...customerLogos, ...customerLogos];
  const logoTrackRef = useRef<HTMLDivElement | null>(null);
  const speedFrameRef = useRef<number | null>(null);

  const easeLogoSpeed = useCallback((targetRate: number) => {
    const animation = logoTrackRef.current?.getAnimations()[0];
    if (!animation) return;

    if (speedFrameRef.current !== null) {
      window.cancelAnimationFrame(speedFrameRef.current);
    }

    const startRate = animation.playbackRate || 1;
    const startTime = performance.now();
    const duration = 720;

    const tick = (now: number) => {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      animation.playbackRate = startRate + (targetRate - startRate) * eased;

      if (progress < 1) {
        speedFrameRef.current = window.requestAnimationFrame(tick);
      } else {
        speedFrameRef.current = null;
      }
    };

    speedFrameRef.current = window.requestAnimationFrame(tick);
  }, []);

  useEffect(() => {
    return () => {
      if (speedFrameRef.current !== null) {
        window.cancelAnimationFrame(speedFrameRef.current);
      }
    };
  }, []);

  return (
    <div className="mx-auto mt-5 flex w-full max-w-[30rem] flex-col items-center gap-2.5 sm:mt-7 sm:max-w-[35rem] sm:gap-3">
      <p className="text-[10px] font-semibold uppercase tracking-normal text-[#756f63] sm:text-[11px]">
        Built for teams selling into restaurants
      </p>
      <div className="flex w-full items-center gap-5 overflow-x-auto px-3 py-1 [scrollbar-width:none] sm:justify-center sm:gap-10 [&::-webkit-scrollbar]:hidden">
        {customerLogos.map((logo) => (
          <div
            className="flex shrink-0 items-center justify-center"
            key={logo.alt}
          >
            <Image
              alt={logo.alt}
              className={`${logo.className} w-auto object-contain opacity-85`}
              height={logo.height}
              src={logo.src}
              width={logo.width}
            />
          </div>
        ))}
      </div>
    </div>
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
              Live coverage:
            </span>{" "}
            LA, OC, SD, SF, San Jose, Seattle, NYC
          </span>
        </p>
      </div>
    </div>
  );
}

export default function LandingPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [shouldLoadHeroMap, setShouldLoadHeroMap] = useState(false);
  const [isHeroMapReady, setIsHeroMapReady] = useState(false);
  const router = useRouter();
  const { isMobile } = useMobile();
  const handleHeroMapReady = useCallback(() => {
    setIsHeroMapReady(true);
  }, []);
  const openRestaurantMap = useCallback(
    (ctaLocation: string) => {
      trackEvent("CTA Clicked", {
        cta_text: "Open RestaurantMap",
        cta_location: ctaLocation,
      });
      router.push(session ? "/restaurantmap" : "/sign-up");
    },
    [router, session]
  );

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
    const loadHeroMap = () => {
      startTransition(() => {
        setShouldLoadHeroMap(true);
      });
    };

    const idleWindow = window as Window & {
      cancelIdleCallback?: (handle: number) => void;
      requestIdleCallback?: (
        callback: () => void,
        options?: { timeout: number },
      ) => number;
    };

    if (typeof idleWindow.requestIdleCallback === "function") {
      const idleId = idleWindow.requestIdleCallback(loadHeroMap, {
        timeout: 1200,
      });
      return () => idleWindow.cancelIdleCallback?.(idleId);
    }

    const timeoutId = window.setTimeout(loadHeroMap, 700);
    return () => window.clearTimeout(timeoutId);
  }, []);

  return (
    <div
      id="landing-page"
      className="relative flex min-h-screen flex-col overflow-x-hidden bg-[#f6f1e9] text-[#18211c]"
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[58rem] bg-[radial-gradient(circle_at_18%_18%,rgba(255,255,255,0.92),transparent_28%),radial-gradient(circle_at_70%_18%,rgba(188,210,198,0.34),transparent_28%),radial-gradient(circle_at_48%_42%,rgba(217,225,214,0.34),transparent_34%),linear-gradient(180deg,rgba(245,240,232,0.98),rgba(245,240,232,0))]" />
      <LiveCoverageBanner />
      <Header session={session} hasBanner />

      <main className="relative z-10 flex-1 pt-[6.9rem] sm:pt-[7.25rem]" role="main">
        <section className="w-full px-4 pb-12 sm:px-6 sm:pb-16 lg:px-10 xl:px-14">
          <div className="mx-auto flex min-h-[calc(100svh-5rem)] max-w-[1180px] flex-col items-center pt-[clamp(2rem,4vh,3.25rem)]">
            <div className="mx-auto flex max-w-[48rem] flex-col items-center text-center">
              <h1
                aria-label="One Place for Finding New Restaurant Openings"
                className="w-full max-w-[46rem] text-[2.16rem] font-semibold leading-[1.01] tracking-normal text-[#17211c] sm:text-[2.65rem] lg:text-[3.18rem] xl:text-[3.48rem]"
              >
                <span className="block">One Place for Finding</span>
                <TextPrism className="mt-0 text-[0.78em] text-[#17211c] sm:text-[0.88em] lg:text-[0.96em]" />
              </h1>
              <p className="mt-4 max-w-[37rem] text-[0.96rem] leading-[1.55] text-[#60675c] sm:text-[1.03rem]">
                The AI alternative to monthly restaurant research reports.
                Permits, inspections, licenses, web activity, and social
                signals, synthesized live in your territory map.
              </p>

              <div className="mt-6 flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row">
                <Button
                  type="button"
                  onClick={() => openRestaurantMap("hero")}
                  className="group inline-flex h-auto w-full items-center justify-center gap-2 rounded-[0.9rem] bg-[#10B981] px-6 py-3 text-[0.95rem] font-semibold text-white shadow-[0_18px_30px_rgba(16,185,129,0.26)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#0ea371] hover:shadow-[0_22px_34px_rgba(16,185,129,0.3)] active:translate-y-0 active:scale-[0.98] sm:w-auto"
                >
                  Open RestaurantMap
                  <ArrowUpRight
                    size={16}
                    className="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  />
                </Button>
                <Button
                  asChild
                  variant="outline"
                  className="inline-flex h-auto w-full items-center justify-center gap-2 rounded-[0.9rem] border border-[#d8d0c3] bg-[#fffdf8] px-6 py-3 text-[0.95rem] font-semibold text-[#353c35] shadow-[0_8px_20px_rgba(53,60,53,0.05)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#c9beaf] hover:bg-white sm:w-auto"
                >
                  <span className="inline-grid min-w-0 grid-cols-[max-content_max-content] items-baseline justify-center gap-x-[0.22em] whitespace-nowrap sm:gap-x-[0.24em]">
                    <span className="justify-self-end">Find</span>
                    <TextPrism
                      align="left"
                      className="w-[15.7ch] justify-self-start text-[#17211c]"
                    />
                  </span>
                  <span className="mt-1.5 flex h-[1.08em] items-center justify-center gap-x-[0.26em] whitespace-nowrap text-[0.9em] leading-none text-[#4a514a] sm:mt-1 sm:text-[0.76em]">
                    <span className="leading-none">on</span>
                    <OpeningSignalHeroWordmark />
                  </span>
                </h1>
                <div className="hidden sm:block">
                  <HeroSignalFlow />
                </div>
                <div className="mt-4 grid w-full max-w-[44rem] items-center justify-items-center gap-3 sm:mt-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-6">
                  <p className="hidden max-w-[27rem] justify-self-start text-left text-[0.98rem] leading-[1.38] text-[#4e584f] sm:block sm:text-[1.01rem]">
                    Monitor permits, licenses, social media, enriched contacts,
                    and lead discovery.
                  </p>
                  <div className="flex w-full flex-row justify-center gap-2 sm:w-auto sm:gap-3">
                    <Button
                      type="button"
                      onClick={() => openRestaurantMap("hero")}
                      className="group inline-flex h-auto min-w-0 flex-1 items-center justify-center gap-1.5 rounded-[0.86rem] bg-[#10B981] px-3 py-2.5 text-[0.82rem] font-semibold text-white shadow-[0_16px_26px_rgba(16,185,129,0.26)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#0ea371] hover:shadow-[0_20px_32px_rgba(16,185,129,0.3)] active:translate-y-0 active:scale-[0.98] sm:w-auto sm:min-w-[9.5rem] sm:flex-none sm:gap-2 sm:px-5 sm:py-3 sm:text-[0.94rem]"
                    >
                      <span className="sm:hidden">Start Free</span>
                      <span className="hidden sm:inline">Start Free Trial</span>
                      <ArrowUpRight
                        size={16}
                        className="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                      />
                    </Button>
                    <Button
                      asChild
                      variant="outline"
                      className="inline-flex h-auto min-w-0 flex-1 items-center justify-center gap-1.5 rounded-[0.86rem] border border-[#d8d0c3] bg-[#fffdf8] px-3 py-2.5 text-[0.82rem] font-semibold text-[#353c35] shadow-none transition-all duration-200 hover:-translate-y-0.5 hover:border-[#c9beaf] hover:bg-white sm:w-auto sm:min-w-[9rem] sm:flex-none sm:gap-2 sm:px-5 sm:py-3 sm:text-[0.94rem]"
                    >
                      <a
                        href="https://calendly.com/matt-openingsignal/openingsignal-demo-remote"
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => {
                          trackEvent("CTA Clicked", {
                            cta_text: "Book a Demo",
                            cta_location: "hero",
                          });
                        }}
                      >
                        <Calendar size={16} />
                        <span className="sm:hidden">Demo</span>
                        <span className="hidden sm:inline">Book a Demo</span>
                      </a>
                    </Button>
                  </div>
                </div>
                <CustomerLogoStrip />
              </div>
            </div>
            <div className="relative h-[26.5rem] overflow-hidden rounded-[1.55rem] border border-[#ded7ca] bg-[#eef3ed] shadow-[0_20px_56px_rgba(36,42,38,0.12)] sm:hidden">
              {!isHeroMapReady ? (
                <div className="absolute inset-0 bg-[linear-gradient(135deg,#eef3ed,#fbf7f0)]">
                  <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(120,134,124,0.12)_1px,transparent_1px),linear-gradient(180deg,rgba(120,134,124,0.12)_1px,transparent_1px)] bg-[size:76px_76px]" />
                </div>
              ) : null}
              {shouldLoadHeroMap && isMobile ? (
                <HeroMap onReady={handleHeroMapReady} variant="background" />
              ) : null}
              <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(246,241,233,0.1),rgba(246,241,233,0)_38%,rgba(246,241,233,0.16))]" />
            </div>
          </div>
        </section>

        <WhatItDoesSection />

        <section className="px-4 py-14 sm:px-6 sm:py-16 lg:px-10 xl:px-14">
          <div className="mx-auto flex max-w-7xl flex-col gap-7 overflow-hidden rounded-[1.35rem] border border-[#ded7ca] bg-[#fffdf8] px-5 py-8 text-[#17211c] shadow-[0_24px_70px_rgba(36,42,38,0.08)] sm:px-8 sm:py-10 lg:flex-row lg:items-center lg:justify-between lg:px-10">
            <h2 className="max-w-3xl text-2xl font-semibold leading-tight tracking-normal sm:text-4xl">
              Turn early restaurant activity into sales opportunities that did
              not exist in your pipeline before.
            </h2>
            <div className="flex shrink-0 flex-col gap-3 sm:flex-row">
              <Button
                type="button"
                onClick={() => openRestaurantMap("final")}
                className="group inline-flex h-auto w-full items-center justify-center gap-2 rounded-[0.9rem] bg-[#10B981] px-6 py-3 text-sm font-semibold text-white shadow-[0_16px_26px_rgba(16,185,129,0.26)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#0ea371] sm:w-auto"
              >
                Open RestaurantMap
                <ArrowUpRight
                  size={16}
                  className="transition-transform duration-200 group-hover:translate-x-0.5"
                />
              </Button>
              <Button
                asChild
                variant="outline"
                className="inline-flex h-auto w-full items-center justify-center gap-2 rounded-[0.9rem] border border-[#d8d0c3] bg-[#fbf8f2] px-6 py-3 text-sm font-semibold text-[#353c35] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#c9beaf] hover:bg-white sm:w-auto"
              >
                <a
                  href="https://calendly.com/matt-openingsignal/openingsignal-demo-remote"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    trackEvent("CTA Clicked", {
                      cta_text: "Talk to Sales",
                      cta_location: "final",
                    });
                  }}
                >
                  Talk to Sales
                  <Calendar size={16} />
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

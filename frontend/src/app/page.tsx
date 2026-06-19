"use client";

import Footer from "@/components/landing/Footer";
import Header from "@/components/landing/Header";
import NewsletterCaptureToast from "@/components/landing/NewsletterCaptureToast";
import TextPrism from "@/components/landing/TextPrism";
import WhatItDoesSection from "@/components/landing/WhatItDoesSection";
import { Button } from "@/components/ui/button";
import { useMobile } from "@/hooks/useMobile";
import { CALENDLY_DEMO_URL } from "@/lib/demo-links";
import { captureWarmLeadEvent } from "@/lib/marketing-capture";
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
    alt: "SpotOn",
    className: "h-[18px] sm:h-[26px]",
    height: 378,
    src: "/logos/spoton.png",
    width: 1279,
  },
  {
    alt: "Clover",
    className: "h-[16px] sm:h-[23px]",
    height: 625,
    src: "/logos/clover.png",
    width: 2560,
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

function CustomerLogoStrip() {
  // Duplicated so the marquee (-50% keyframe) loops seamlessly.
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
    const startedAt = performance.now();
    const durationMs = 450;

    const step = (now: number) => {
      const progress = Math.min((now - startedAt) / durationMs, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      animation.playbackRate = startRate + (targetRate - startRate) * eased;

      if (progress < 1) {
        speedFrameRef.current = window.requestAnimationFrame(step);
      } else {
        speedFrameRef.current = null;
      }
    };

    speedFrameRef.current = window.requestAnimationFrame(step);
  }, []);

  return (
    <div className="mx-auto mt-5 flex w-full max-w-[30rem] flex-col items-center gap-2.5 sm:mt-7 sm:max-w-[35rem] sm:gap-3">
      <p className="text-[10px] font-semibold uppercase tracking-normal text-[#756f63] sm:text-[11px]">
        Built for teams selling into restaurants
      </p>
      <div className="logo-carousel relative w-full overflow-hidden py-1">
        <div className="logo-carousel-track flex w-max items-center gap-x-6 sm:gap-x-8">
          {carouselLogos.map((logo, index) => (
            <div
              className="flex min-w-[4.75rem] shrink-0 items-center justify-center opacity-90 transition duration-200 hover:opacity-100 sm:min-w-[5.7rem]"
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

          .logo-carousel-track {
            animation: logoMarquee 22s linear infinite;
          }

          .logo-carousel:hover .logo-carousel-track {
            animation-duration: 58s;
          }

          @keyframes logoMarquee {
            from {
              transform: translate3d(0, 0, 0);
            }
            to {
              transform: translate3d(-50%, 0, 0);
            }
          }

          @media (prefers-reduced-motion: reduce) {
            .logo-carousel-track {
              animation: none;
              transform: translate3d(0, 0, 0);
            }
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
    <div
      className="mt-4 flex w-full max-w-[41rem] items-center justify-center rounded-full border border-[#e1d8ca] bg-[#fffaf1]/82 px-2 py-1.5 text-[#3c463e] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_10px_24px_rgba(36,42,38,0.04)] sm:mt-5 sm:px-3"
      aria-label="Early filings flow into LLM analysis, contact data, and a sales ready lead"
    >
      {heroSignalFlow.map((item, index) => (
        <div className="flex min-w-0 items-center" key={item.label}>
          <span className="flex min-w-0 items-center gap-1.5 rounded-full px-1 py-1 text-[0.68rem] font-semibold leading-none text-[#39443c] sm:gap-2 sm:px-1.5 sm:text-[0.74rem]">
            <item.Icon
              className={`h-4 w-4 shrink-0 ${item.color}`}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">{item.label}</span>
          </span>
          {index < heroSignalFlow.length - 1 ? (
            <ArrowRight
              className="mx-0.5 h-3.5 w-3.5 shrink-0 text-[#9c9385] sm:mx-1 sm:h-4 sm:w-4"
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
    <span className="inline-flex items-center gap-[0.2em] leading-none text-[#17211c]">
      <svg
        aria-hidden="true"
        className="h-[0.92em] w-[0.92em] shrink-0"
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
              Pre opening coverage:
            </span>{" "}
            LA, OC, SD, SF, SJ, Seattle, NYC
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
  const [leadPhraseWidth, setLeadPhraseWidth] = useState(0);
  const [leadLineScale, setLeadLineScale] = useState(1);
  const heroHeadlineRef = useRef<HTMLHeadingElement | null>(null);
  const heroFindRef = useRef<HTMLSpanElement | null>(null);
  const router = useRouter();
  const { isMobile } = useMobile();
  const handleHeroMapReady = useCallback(() => {
    setIsHeroMapReady(true);
  }, []);
  const startFreeTrial = useCallback(
    (ctaLocation: string) => {
      trackEvent("CTA Clicked", {
        cta_text: "Start Free Trial",
        cta_location: ctaLocation,
      });
      if (session?.user?.email) {
        captureWarmLeadEvent({
          eventType: "trial.started",
          source: ctaLocation,
          email: session.user.email,
          intent: "trial",
          plan: "pro",
        });
      }
      router.push(
        session
          ? "/onboarding/survey?intent=trial&plan=pro"
          : "/sign-up?intent=trial&plan=pro"
      );
    },
    [router, session],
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

  useEffect(() => {
    const updateLeadLineScale = () => {
      const headline = heroHeadlineRef.current;
      const findLabel = heroFindRef.current;

      if (!headline || !findLabel || !leadPhraseWidth) {
        setLeadLineScale(1);
        return;
      }

      if (window.matchMedia("(min-width: 1024px)").matches) {
        setLeadLineScale(1);
        return;
      }

      const availableWidth = Math.max(
        240,
        headline.getBoundingClientRect().width - 32,
      );
      const findWidth = findLabel.getBoundingClientRect().width;
      const requiredWidth = findWidth + leadPhraseWidth + 12;
      const nextScale =
        requiredWidth > availableWidth
          ? Math.max(0.68, availableWidth / requiredWidth)
          : 1;

      setLeadLineScale((current) =>
        Math.abs(current - nextScale) > 0.01 ? nextScale : current,
      );
    };

    updateLeadLineScale();
    window.addEventListener("resize", updateLeadLineScale);
    document.fonts?.ready.then(updateLeadLineScale).catch(() => undefined);

    return () => window.removeEventListener("resize", updateLeadLineScale);
  }, [leadPhraseWidth]);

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
          <div className="relative mx-auto max-w-[1240px] overflow-hidden bg-transparent lg:min-h-[44rem] lg:rounded-[2.35rem] lg:border lg:border-[#ded7ca] lg:bg-[#eef3ed] lg:shadow-[0_26px_76px_rgba(36,42,38,0.14)]">
            <div className="absolute inset-0 hidden lg:block">
              {!isHeroMapReady ? (
                <div className="absolute inset-0 bg-[linear-gradient(135deg,#eef3ed,#fbf7f0)]">
                  <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(120,134,124,0.13)_1px,transparent_1px),linear-gradient(180deg,rgba(120,134,124,0.13)_1px,transparent_1px)] bg-[size:82px_82px]" />
                </div>
              ) : null}
              {shouldLoadHeroMap && !isMobile ? (
                <HeroMap onReady={handleHeroMapReady} variant="background" />
              ) : null}
            </div>
            <div className="absolute inset-0 hidden bg-[linear-gradient(180deg,rgba(246,241,233,0.12),rgba(246,241,233,0.28)_50%,rgba(246,241,233,0.34))] lg:block" />
            <div className="relative z-10 flex items-start justify-center px-0 pb-3 pt-0 lg:min-h-[44rem] lg:px-8 lg:pb-7 lg:pt-10">
              <div className="relative isolate mx-auto flex w-full max-w-none flex-col items-center overflow-hidden rounded-[1.45rem] border border-[#e2d8ca]/80 bg-[#fffdf8]/86 px-2.5 py-6 text-center shadow-[0_18px_46px_rgba(36,42,38,0.11)] backdrop-blur-xl min-[390px]:px-3 min-[390px]:py-7 lg:max-w-[68rem] lg:rounded-[1.8rem] lg:border-[#e2d8ca] lg:bg-[#fffdf8]/92 lg:px-8 lg:py-7 lg:shadow-[0_22px_70px_rgba(36,42,38,0.16)] lg:backdrop-blur-2xl">
                <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(circle_at_50%_102%,rgba(16,185,129,0.13),transparent_52%)]" />
                <h1
                  ref={heroHeadlineRef}
                  aria-label="Find pre-opening leads on OpeningSignal"
                  className="w-full max-w-full text-[1.5rem] font-semibold leading-[1.03] tracking-normal text-[#17211c] min-[390px]:text-[1.58rem] min-[430px]:text-[1.68rem] lg:max-w-[66rem] lg:text-[3.5rem] lg:leading-[1.04] xl:text-[3.78rem]"
                >
                  <span className="block w-full text-center">
                    <span
                      data-lead-line
                      className="inline-grid min-w-0 grid-cols-[max-content_max-content] items-baseline justify-center gap-x-[0.22em] whitespace-nowrap transition-transform duration-300 ease-out lg:gap-x-[0.24em]"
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
                        className="w-[15.7ch] justify-self-start text-[#17211c]"
                        onActiveWidthChange={setLeadPhraseWidth}
                      />
                    </span>
                  </span>
                  <span className="mt-3 flex h-[1.08em] w-full items-center justify-center gap-x-[0.28em] whitespace-nowrap text-[1.02em] leading-none text-[#3f4841] lg:mt-1 lg:text-[0.76em]">
                    <span className="leading-none">on</span>
                    <OpeningSignalHeroWordmark />
                  </span>
                </h1>
                <div className="hidden lg:block">
                  <HeroSignalFlow />
                </div>
                <div className="mt-4 grid w-full max-w-[44rem] items-center justify-items-center gap-3 lg:mt-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-6">
                  <p className="hidden max-w-[27rem] justify-self-start text-left text-[0.98rem] leading-[1.38] text-[#4e584f] lg:block lg:text-[1.01rem]">
                    Monitor permits, licenses, social media, enriched contacts,
                    and lead discovery.
                  </p>
                  <div className="flex w-full flex-row justify-center gap-2 lg:w-auto lg:gap-3">
                    <Button
                      type="button"
                      onClick={() => startFreeTrial("hero")}
                      className="group inline-flex h-auto min-w-0 flex-1 items-center justify-center gap-1.5 rounded-[0.86rem] bg-[#10B981] px-3 py-2.5 text-[0.82rem] font-semibold text-white shadow-[0_16px_26px_rgba(16,185,129,0.26)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#0ea371] hover:shadow-[0_20px_32px_rgba(16,185,129,0.3)] active:translate-y-0 active:scale-[0.98] lg:w-auto lg:min-w-[9.5rem] lg:flex-none lg:gap-2 lg:px-5 lg:py-3 lg:text-[0.94rem]"
                    >
                      <span className="lg:hidden">Start Free</span>
                      <span className="hidden lg:inline">Start Free Trial</span>
                      <ArrowUpRight
                        size={16}
                        className="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                      />
                    </Button>
                    <Button
                      asChild
                      variant="outline"
                      className="inline-flex h-auto min-w-0 flex-1 items-center justify-center gap-1.5 rounded-[0.86rem] border border-[#d8d0c3] bg-[#fffdf8] px-3 py-2.5 text-[0.82rem] font-semibold text-[#353c35] shadow-none transition-all duration-200 hover:-translate-y-0.5 hover:border-[#c9beaf] hover:bg-white lg:w-auto lg:min-w-[9rem] lg:flex-none lg:gap-2 lg:px-5 lg:py-3 lg:text-[0.94rem]"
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
                        <span className="lg:hidden">Demo</span>
                        <span className="hidden lg:inline">Book a Demo</span>
                      </a>
                    </Button>
                  </div>
                </div>
              </div>
              <CustomerLogoStrip />
            </div>
            <div className="relative h-[26.5rem] overflow-hidden rounded-[1.55rem] border border-[#ded7ca] bg-[#eef3ed] shadow-[0_20px_56px_rgba(36,42,38,0.12)] lg:hidden">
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
                onClick={() => startFreeTrial("final")}
                className="group inline-flex h-auto w-full items-center justify-center gap-2 rounded-[0.9rem] bg-[#10B981] px-6 py-3 text-sm font-semibold text-white shadow-[0_16px_26px_rgba(16,185,129,0.26)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#0ea371] sm:w-auto"
              >
                Start Free Trial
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
                  href={CALENDLY_DEMO_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    trackEvent("CTA Clicked", {
                      cta_text: "Talk to Sales",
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
                  Talk to Sales
                  <Calendar size={16} />
                </a>
              </Button>
            </div>
          </div>
        </section>
      </main>

      <Footer />
      <NewsletterCaptureToast />
    </div>
  );
}

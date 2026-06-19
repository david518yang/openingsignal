"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { ArrowUpRight, Calendar, Menu, X } from "lucide-react";
import IndustriesDropdown from "./IndustriesDropdown";
import type { Session } from "@supabase/supabase-js";
import { Button } from "@/components/ui/button";
import { CALENDLY_DEMO_URL } from "@/lib/demo-links";
import { captureWarmLeadEvent } from "@/lib/marketing-capture";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

interface HeaderProps {
  session?: Session | null;
  hasBanner?: boolean;
  hideMobileBrandUntilHeroPast?: boolean;
}

export default function Header({
  session,
  hasBanner = true,
  hideMobileBrandUntilHeroPast = false,
}: HeaderProps) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileBrandVisible, setMobileBrandVisible] = useState(
    !hideMobileBrandUntilHeroPast,
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const trialHref = session ? "/restaurantmap" : "/sign-up?intent=trial&plan=pro";
  const primaryCtaLabel = session ? "Open Map" : "Start Free Trial";

  useEffect(() => {
    let ticking = false;

    const updateScrollState = () => {
      const scrollY = window.scrollY;
      setScrolled(scrollY > 50);

      if (hideMobileBrandUntilHeroPast) {
        setMobileBrandVisible(scrollY > window.innerHeight * 0.72);
      } else {
        setMobileBrandVisible(true);
      }
    };

    const handleScroll = () => {
      if (!ticking) {
        requestAnimationFrame(() => {
          updateScrollState();
          ticking = false;
        });
        ticking = true;
      }
    };

    updateScrollState();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [hideMobileBrandUntilHeroPast]);

  return (
    <header
      className={`fixed z-50 left-0 right-0 pt-6 pb-6 px-6 sm:px-12 ${hasBanner ? "top-8" : "top-0"}`}
    >
      <div className="w-full max-w-7xl mx-auto relative">
        {/* Rounded background that appears on scroll */}
        <div
          className={`absolute -inset-x-8 -inset-y-5 sm:-inset-x-10 rounded-2xl transition-all duration-300 ${
            scrolled
              ? "bg-white/95 backdrop-blur-sm shadow-lg opacity-100"
              : "opacity-0"
          }`}
        />
        <div className="relative flex items-center justify-between">
          <Link
            href="/"
            className={`text-2xl font-bold tracking-normal text-slate-900 transition-all duration-300 hover:opacity-80 ${
              mobileBrandVisible
                ? "max-lg:translate-y-0 max-lg:opacity-100"
                : "max-lg:pointer-events-none max-lg:translate-y-1 max-lg:opacity-0"
            }`}
            aria-label="OpeningSignal home"
          >
            OpeningSignal
          </Link>

          {/* Desktop Navigation */}
          <nav
            aria-label="Main navigation"
            className="hidden items-center gap-8 lg:flex"
          >
            <IndustriesDropdown />
            <Link
              href="/pricing"
              className="text-sm font-medium text-slate-600 transition-colors duration-200 hover:text-slate-900 whitespace-nowrap"
            >
              Pricing
            </Link>
            {session && (
              <Link
                href="/referrals"
                className="text-sm font-medium text-slate-600 transition-colors duration-200 hover:text-slate-900 whitespace-nowrap"
              >
                Referrals
              </Link>
            )}
            <Link
              href={session ? "/restaurantmap" : "/sign-in"}
              className="text-sm font-medium text-slate-600 transition-colors duration-200 hover:text-slate-900 whitespace-nowrap"
            >
              {session ? "RestaurantMap" : "Sign In"}
            </Link>
            <Button
              asChild
              variant="outline"
              className="h-10 min-w-[8.6rem] rounded-lg border-[#d8d0c3] bg-[#fffdf8]/88 px-4 text-sm font-semibold text-[#303a33] shadow-sm hover:bg-white"
            >
              <a
                href={CALENDLY_DEMO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="whitespace-nowrap"
                onClick={() => {
                  if (session?.user?.email) {
                    captureWarmLeadEvent({
                      eventType: "demo.intent",
                      source: "header",
                      email: session.user.email,
                      intent: "demo",
                    });
                  }
                }}
              >
                <Calendar size={15} />
                Book Demo
              </a>
            </Button>
            <Button
              asChild
              className="h-10 min-w-[10.25rem] rounded-lg bg-emerald-500 px-5 text-sm font-semibold text-white shadow-md shadow-emerald-500/25 hover:bg-emerald-600 hover:shadow-lg"
            >
              <Link
                href={trialHref}
                className="whitespace-nowrap"
              >
                {primaryCtaLabel}
                <ArrowUpRight size={16} />
              </Link>
            </Button>
          </nav>

          {/* Mobile Menu Button */}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="text-slate-600 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </Button>
        </div>

        <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
          <SheetContent
            side="top"
            className="rounded-b-2xl border-x-0 border-t-0 bg-white/95 px-6 pb-6 pt-16 backdrop-blur-md lg:hidden"
          >
            <SheetHeader className="sr-only">
              <SheetTitle>Navigation</SheetTitle>
              <SheetDescription>Browse OpeningSignal pages</SheetDescription>
            </SheetHeader>
            <div className="flex flex-col gap-4">
              <IndustriesDropdown />
              <Link
                href="/pricing"
                className="text-sm font-medium text-slate-600 transition-colors duration-200 hover:text-slate-900"
                onClick={() => setMobileMenuOpen(false)}
              >
                Pricing
              </Link>
              {session ? (
                <Link
                  href="/referrals"
                  className="text-sm font-medium text-slate-600 transition-colors duration-200 hover:text-slate-900"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Referrals
                </Link>
              ) : null}
              <Link
                href={session ? "/restaurantmap" : "/sign-in"}
                className="text-sm font-medium text-slate-600 transition-colors duration-200 hover:text-slate-900"
                onClick={() => setMobileMenuOpen(false)}
              >
                {session ? "RestaurantMap" : "Sign In"}
              </Link>
              <Button
                asChild
                variant="outline"
                className="h-11 w-full rounded-lg border-[#d8d0c3] bg-[#fffdf8] px-5 text-sm font-semibold text-[#303a33]"
              >
                <a
                  href={CALENDLY_DEMO_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    if (session?.user?.email) {
                      captureWarmLeadEvent({
                        eventType: "demo.intent",
                        source: "mobile_header",
                        email: session.user.email,
                        intent: "demo",
                      });
                    }
                  }}
                >
                  <Calendar size={16} />
                  Book Demo
                </a>
              </Button>
              <Button
                asChild
                className="h-11 w-full rounded-lg bg-emerald-500 px-5 text-sm font-semibold text-white shadow-md shadow-emerald-500/25 hover:bg-emerald-600"
              >
                <Link
                  href={trialHref}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  {primaryCtaLabel}
                  <ArrowUpRight size={16} />
                </Link>
              </Button>
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  );
}

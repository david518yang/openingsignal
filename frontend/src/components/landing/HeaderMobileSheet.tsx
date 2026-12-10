"use client";

import Link from "next/link";
import { Calendar } from "lucide-react";
import type { Session } from "@supabase/supabase-js";
import IndustriesDropdown from "./IndustriesDropdown";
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

export default function HeaderMobileSheet({
  open,
  onOpenChange,
  session,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  session?: Session | null;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="top"
        className="rounded-b-2xl border-x-0 border-t-0 bg-white/95 px-6 pb-6 pt-16 backdrop-blur-md lg:hidden"
      >
        <SheetHeader className="sr-only">
          <SheetTitle>Navigation</SheetTitle>
          <SheetDescription>Browse OpeningSignal pages</SheetDescription>
        </SheetHeader>
        <div className="flex flex-col gap-4">
          <IndustriesDropdown variant="inline" onNavigate={() => onOpenChange(false)} />
          <Link
            href="/coverage"
            className="text-sm font-medium text-slate-600 transition-colors duration-200 hover:text-slate-900"
            onClick={() => onOpenChange(false)}
          >
            Coverage
          </Link>
          <Link
            href="/pricing"
            className="text-sm font-medium text-slate-600 transition-colors duration-200 hover:text-slate-900"
            onClick={() => onOpenChange(false)}
          >
            Pricing
          </Link>
          {session ? (
            <Link
              href="/referrals"
              className="text-sm font-medium text-slate-600 transition-colors duration-200 hover:text-slate-900"
              onClick={() => onOpenChange(false)}
            >
              Referrals
            </Link>
          ) : null}
          <Link
            href={session ? "/restaurantmap" : "/sign-in"}
            className="text-sm font-medium text-slate-600 transition-colors duration-200 hover:text-slate-900"
            onClick={() => onOpenChange(false)}
          >
            {session ? "RestaurantMap" : "Sign In"}
          </Link>
          <Button
            asChild
            className="h-11 w-full rounded-lg bg-emerald-700 px-5 text-sm font-semibold text-white shadow-md shadow-emerald-700/25 hover:bg-emerald-800"
          >
            <a
              href={CALENDLY_DEMO_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                onOpenChange(false);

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
        </div>
      </SheetContent>
    </Sheet>
  );
}

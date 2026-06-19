"use client";

import { FormEvent, useEffect, useState } from "react";
import { ArrowUpRight, Mail, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/sonner";

const STORAGE_KEY = "os_newsletter_toast_dismissed";
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function NewsletterCaptureToast() {
  const [isVisible, setIsVisible] = useState(false);
  const [email, setEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (window.localStorage.getItem(STORAGE_KEY) === "1") return;

    const timeoutId = window.setTimeout(() => setIsVisible(true), 5400);
    return () => window.clearTimeout(timeoutId);
  }, []);

  const dismiss = () => {
    window.localStorage.setItem(STORAGE_KEY, "1");
    setIsVisible(false);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalized = email.trim().toLowerCase();

    if (!EMAIL_REGEX.test(normalized)) {
      toast.error({
        title: "Enter a work email",
        description: "Use the inbox where you want sample territory updates.",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/marketing/lead-capture", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event_type: "newsletter.signup",
          source: "landing_newsletter_toast",
          email: normalized,
          page_path: window.location.pathname,
          intent: "newsletter",
        }),
      });

      if (!response.ok) throw new Error("Signup failed");

      window.localStorage.setItem(STORAGE_KEY, "1");
      setIsVisible(false);
      toast.success({
        title: "You're on the list",
        description: "We'll send practical opening signals, not generic noise.",
      });
    } catch {
      toast.error({
        title: "Could not save email",
        description: "Please try again in a moment.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isVisible) return null;

  return (
    <aside className="fixed bottom-4 right-4 z-[70] w-[calc(100vw-2rem)] max-w-[24.5rem] rounded-[1rem] border border-[#ded7ca] bg-[#fffdf8]/96 p-4 text-[#17211c] shadow-[0_24px_70px_rgba(36,42,38,0.18)] backdrop-blur sm:bottom-5 sm:right-5">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[0.75rem] bg-[#e8f8f1] text-[#0f8f61]">
          <Mail className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold leading-5">
                Want sample leads from your market?
              </p>
              <p className="mt-1 text-xs leading-5 text-[#60675c]">
                Get a short weekly signal digest before you start a full trial.
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7 shrink-0 rounded-full text-[#60675c]"
              onClick={dismiss}
              aria-label="Dismiss newsletter signup"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          <form onSubmit={handleSubmit} className="mt-3 flex gap-2">
            <Input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@company.com"
              className="h-10 rounded-[0.72rem] border-[#d8d0c3] bg-white text-sm"
              disabled={isSubmitting}
            />
            <Button
              type="submit"
              size="icon"
              disabled={isSubmitting}
              className="h-10 w-10 shrink-0 rounded-[0.72rem] bg-[#10B981] text-white hover:bg-[#0ea371]"
              aria-label="Subscribe"
            >
              <ArrowUpRight className="h-4 w-4" />
            </Button>
          </form>
        </div>
      </div>
    </aside>
  );
}

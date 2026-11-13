"use client";

import { useState, type FormEvent } from "react";
import { ArrowRight } from "lucide-react";
import { CALENDLY_DEMO_URL } from "@/lib/demo-links";
import { trackEvent } from "@/lib/mixpanel";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ZIP_REGEX = /^\d{5}$/;

type Status = "idle" | "sending" | "sent" | "error";

interface LeadCaptureFormProps {
  industry: string;
  /** Where on the page the form sits, for attribution. */
  placement: "hero" | "footer";
}

function calendlyUrl(email: string, industry: string): string {
  const url = new URL(CALENDLY_DEMO_URL);
  url.searchParams.set("email", email);
  url.searchParams.set("utm_source", "website");
  url.searchParams.set("utm_medium", "industry_page");
  url.searchParams.set("utm_campaign", industry);
  return url.toString();
}

export default function LeadCaptureForm({ industry, placement }: LeadCaptureFormProps) {
  const [email, setEmail] = useState("");
  const [zip, setZip] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    const cleanZip = zip.trim();
    if (!EMAIL_REGEX.test(cleanEmail)) {
      setError("Enter a valid work email.");
      return;
    }
    if (!ZIP_REGEX.test(cleanZip)) {
      setError("Enter a 5-digit ZIP code.");
      return;
    }

    setError(null);
    setStatus("sending");
    try {
      const response = await fetch("/api/marketing/lead-capture", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event_type: "demo.requested",
          source: `industry_${industry}_${placement}`,
          email: cleanEmail,
          intent: "sample_leads",
          page_path: window.location.pathname,
          metadata: { industry, zip: cleanZip, form: "industry_sample_leads", placement },
        }),
      });
      if (!response.ok) throw new Error(`lead capture ${response.status}`);
      setStatus("sent");
      void trackEvent("Lead Form Submitted", {
        form: "industry_sample_leads",
        industry,
        placement,
      });
    } catch {
      setStatus("error");
      setError("Something went wrong. Email support@openingsignal.com and we will reply today.");
    }
  }

  if (status === "sent") {
    return (
      <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-4 text-sm text-slate-700" role="status">
        <p className="font-semibold text-slate-900">Request received.</p>
        <p className="mt-1">
          We will email recent leads near {zip} to {email.trim()}. Want to see the map sooner?
        </p>
        <a
          href={calendlyUrl(email.trim(), industry)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => void trackEvent("CTA Clicked", { cta_text: "Book a walkthrough", cta_location: `industry_${placement}_success` })}
          className="mt-3 inline-flex items-center gap-1.5 font-semibold text-emerald-800 underline-offset-4 hover:underline"
        >
          Book a 20-minute walkthrough
          <ArrowRight size={14} aria-hidden />
        </a>
      </div>
    );
  }

  const emailId = `lead-email-${placement}`;
  const zipId = `lead-zip-${placement}`;

  return (
    <form onSubmit={handleSubmit} noValidate className="w-full">
      <div className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor={emailId} className="sr-only">Work email</label>
        <input
          id={emailId}
          type="email"
          autoComplete="email"
          placeholder="Work email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="h-11 w-full min-w-0 rounded-lg sm:flex-[2] border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/15"
        />
        <label htmlFor={zipId} className="sr-only">Territory ZIP code</label>
        <input
          id={zipId}
          inputMode="numeric"
          autoComplete="postal-code"
          maxLength={5}
          placeholder="ZIP code"
          value={zip}
          onChange={(event) => setZip(event.target.value.replace(/\D/g, ""))}
          className="h-11 w-full min-w-0 rounded-lg sm:flex-1 border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/15 sm:max-w-[9.5rem]"
        />
        <button
          type="submit"
          disabled={status === "sending"}
          className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-5 text-sm font-semibold text-white transition-colors hover:bg-emerald-600 disabled:opacity-60"
        >
          {status === "sending" ? "Sending…" : "Get sample leads"}
        </button>
      </div>
      <p className={`mt-2 text-xs ${error ? "text-red-700" : "text-slate-500"}`} aria-live="polite">
        {error ?? "Free. We reply with real pre-opening leads near your ZIP."}
      </p>
    </form>
  );
}

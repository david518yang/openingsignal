"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Check, Copy } from "lucide-react";
import type { BookedDemo } from "@/lib/demo-booking/contract";
import { readBookedDemo } from "@/lib/demo-booking/navigation";
import { formatDay, formatTimeRange } from "@/lib/demo-booking/schedule";
import { zoneAbbreviation } from "@/lib/demo-booking/time-zones";

function MeetLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // The link itself still works when the browser blocks the clipboard.
    }
  };

  return (
    <div className="mt-6 flex items-center gap-1 rounded-2xl bg-white p-1.5 shadow-[0_10px_30px_rgba(36,42,38,0.08)]">
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="flex h-11 min-w-0 items-center gap-3 rounded-xl px-3.5 text-[15px] font-medium text-[#17211c] transition-colors hover:bg-[#eaf1e9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857]"
      >
        <Image src="/icons/google-meet.webp" alt="Google Meet" width={25} height={20} unoptimized />
        <span className="truncate">{url.replace("https://", "")}</span>
      </a>
      <button
        type="button"
        onClick={() => void copy()}
        aria-label={copied ? "Copied" : "Copy the Google Meet link"}
        className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-[#4e584f] transition-colors hover:bg-[#eaf1e9] hover:text-[#17211c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857]"
      >
        {copied ? <Check aria-hidden size={17} className="text-[#047857]" /> : <Copy aria-hidden size={17} />}
      </button>
    </div>
  );
}

function BookedDetails({ demo }: { demo: BookedDemo }) {
  const start = new Date(demo.start);

  return (
    <>
      <p className="mt-6 text-xl font-semibold tracking-[-0.01em]">{formatDay(start, demo.timeZone)}</p>
      <p className="mt-1 text-[17px] text-[#4e584f]">
        {formatTimeRange(start, new Date(demo.end), demo.timeZone)} {zoneAbbreviation(demo.timeZone, start)}
      </p>
      {demo.meetUrl ? <MeetLink url={demo.meetUrl} /> : null}
      <p className="mt-6 max-w-[24rem] text-pretty text-[15px] leading-relaxed text-[#4e584f]">
        {demo.sample
          ? "This is a preview. Nothing was booked and no email was sent."
          : demo.emailSent
            ? `We sent a calendar invite and a confirmation to ${demo.email}.`
            : `We sent a calendar invite to ${demo.email}.`}
      </p>
    </>
  );
}

export default function ScheduledCard() {
  const [demo, setDemo] = useState<BookedDemo | null>(null);

  // The booking lives in this tab's storage, so it is read after hydration.
  useEffect(() => setDemo(readBookedDemo()), []);

  return (
    <div className="flex flex-col items-center text-center">
      <svg width="72" height="72" viewBox="0 0 40 40" fill="none" aria-hidden className="mb-6">
        <circle cx="20" cy="20" r="20" fill="#047857" className="demo-check-disc" />
        <path
          d="m12.5 20.5 5 5 10-10.5"
          stroke="#fffdf8"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength={1}
          className="demo-check-mark"
        />
      </svg>
      <h1 className="text-balance text-[1.75rem] font-semibold leading-tight tracking-[-0.02em] sm:text-4xl">
        Your demo is scheduled
      </h1>
      {demo ? (
        <BookedDetails demo={demo} />
      ) : (
        <p className="mt-3 max-w-[24rem] text-pretty text-[15px] leading-relaxed text-[#4e584f]">
          The time and Google Meet link are in your calendar invite.
        </p>
      )}
    </div>
  );
}

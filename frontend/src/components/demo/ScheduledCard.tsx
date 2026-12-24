import Image from "next/image";
import { DialogTitle } from "@/components/ui/dialog";
import type { BookedDemo } from "@/lib/demo-booking/contract";
import { shortMeetUrl } from "@/lib/demo-booking/meet-url";
import { formatDay, formatTimeRange } from "@/lib/demo-booking/schedule";
import { zoneAbbreviation } from "@/lib/demo-booking/time-zones";

function MeetLink({ url }: { url: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="mt-6 inline-flex h-12 items-center gap-3 rounded-xl bg-[#f6f1e9] px-5 text-[15px] font-medium text-[#17211c] transition-colors hover:text-[#047857] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857]"
    >
      <Image src="/icons/google-meet.webp" alt="Google Meet" width={25} height={20} unoptimized />
      {shortMeetUrl(url)}
    </a>
  );
}

function BookedDetails({ demo }: { demo: BookedDemo }) {
  const start = new Date(demo.start);

  return (
    <>
      <p className="mt-4 text-[17px] font-medium">{formatDay(start, demo.timeZone)}</p>
      <p className="mt-0.5 text-[15px] text-[#4e584f]">
        {formatTimeRange(start, new Date(demo.end), demo.timeZone)} {zoneAbbreviation(demo.timeZone, start)}
      </p>
      {demo.meetUrl ? <MeetLink url={demo.meetUrl} /> : null}
      <p className="mt-6 max-w-[20rem] text-pretty text-sm leading-relaxed text-[#4e584f]">
        {demo.sample
          ? "This is a preview. Nothing was booked and no email was sent."
          : demo.emailSent
            ? `We sent a calendar invite and a confirmation to ${demo.email}.`
            : `We sent a calendar invite to ${demo.email}.`}
      </p>
    </>
  );
}

/** The last step of the booking modal. Without a stored booking it shows the short form. */
export default function ScheduledCard({ demo }: { demo: BookedDemo | null }) {
  return (
    <div className="flex flex-col items-center px-6 pb-9 pt-11 text-center duration-300 animate-in fade-in-0 motion-reduce:animate-none">
      <svg width="60" height="60" viewBox="0 0 40 40" fill="none" aria-hidden className="mb-5">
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
      <DialogTitle className="text-balance text-2xl font-semibold leading-tight tracking-[-0.02em] text-[#17211c]">
        Your demo is scheduled
      </DialogTitle>
      {demo ? (
        <BookedDetails demo={demo} />
      ) : (
        <p className="mt-3 max-w-[20rem] text-pretty text-[15px] leading-relaxed text-[#4e584f]">
          The time and Google Meet link are in your calendar invite.
        </p>
      )}
    </div>
  );
}

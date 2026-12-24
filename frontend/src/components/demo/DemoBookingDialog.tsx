"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { CALENDLY_DEMO_URL } from "@/lib/demo-links";
import { availabilitySchema, bookedDemoSchema, bookingErrorSchema } from "@/lib/demo-booking/contract";
import {
  bookingSource,
  DEMO_SCHEDULED_PATH,
  demoOpenedFrom,
  saveBookedDemo,
} from "@/lib/demo-booking/navigation";
import {
  dayFromKey,
  dayKey,
  daySlots,
  formatShortDay,
  formatTime,
  formatTimeRange,
  slotEnd,
} from "@/lib/demo-booking/schedule";
import {
  resolveDemoTimeZone,
  timeZoneCookie,
  zoneAbbreviation,
  type DemoTimeZone,
} from "@/lib/demo-booking/time-zones";
import { trackEvent } from "@/lib/mixpanel";
import DayGrid from "./DayGrid";
import DemoDetailsForm, { type DemoDetails, type DemoFieldErrors } from "./DemoDetailsForm";
import TimeZoneSelect from "./TimeZoneSelect";

const UNAVAILABLE = "Something went wrong and nothing was booked. Please try again.";
const RATE_LIMITED = "You already have a demo booked. Email matt@openingsignal.com to change it.";
const SLOT_TAKEN = "That time was just taken. Please pick another.";

const paperShadow = "shadow-[0_26px_76px_rgba(23,33,28,0.28)]";

export default function DemoBookingDialog() {
  const router = useRouter();
  const [now] = useState(() => new Date());

  const [timeZone, setTimeZone] = useState<DemoTimeZone>(() =>
    resolveDemoTimeZone(document.cookie, Intl.DateTimeFormat().resolvedOptions().timeZone),
  );

  const [slots, setSlots] = useState<Date[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [day, setDay] = useState<string | null>(null);
  const [slot, setSlot] = useState<Date | null>(null);

  const [details, setDetails] = useState<DemoDetails>(() => ({
    name: "",
    email: new URLSearchParams(window.location.search).get("email") ?? "",
    territory: "",
    website: "",
  }));

  const [isScheduling, setIsScheduling] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<DemoFieldErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const timesRef = useRef<HTMLDivElement>(null);

  const loadSlots = useCallback(async () => {
    setLoadFailed(false);

    try {
      const response = await fetch("/api/demo/availability", { cache: "no-store" });

      if (!response.ok) throw new Error(`availability ${response.status}`);

      const body = availabilitySchema.parse(await response.json());
      setSlots(body.slots.map((start) => new Date(start)));
    } catch (error) {
      console.error("Demo times failed to load:", error);
      setLoadFailed(true);
    }
  }, []);

  useEffect(() => {
    void loadSlots();
  }, [loadSlots]);

  const slotsByDay = useMemo(() => {
    if (!slots) return null;

    const byDay = new Map<string, Date[]>();

    for (const start of slots) {
      const key = dayKey(start, timeZone);
      byDay.set(key, [...(byDay.get(key) ?? []), start]);
    }

    return byDay;
  }, [slots, timeZone]);

  const openDays = useMemo(() => (slotsByDay ? new Set(slotsByDay.keys()) : null), [slotsByDay]);
  const openTimes = new Set(((day && slotsByDay?.get(day)) || []).map((start) => start.getTime()));
  const showsTimes = !slot && openTimes.size > 0;

  useEffect(() => {
    // On a phone the times open below the grid; bring them into view.
    if (day && window.matchMedia("(max-width: 639px)").matches) {
      const timer = setTimeout(
        () => timesRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }),
        260,
      );

      return () => clearTimeout(timer);
    }
  }, [day]);

  const close = () => {
    if (isScheduling) return;

    if (demoOpenedFrom()) router.back();
    else router.replace("/");
  };

  const changeTimeZone = (zone: DemoTimeZone) => {
    setTimeZone(zone);
    document.cookie = timeZoneCookie(zone);
  };

  const backToTimes = (nextMessage: string | null) => {
    setSlot(null);
    setMessage(nextMessage);
    setFieldErrors({});
  };

  const schedule = async () => {
    if (!slot) return;

    setIsScheduling(true);
    setMessage(null);
    setFieldErrors({});

    try {
      const response = await fetch("/api/demo/book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...details, start: slot.toISOString(), timeZone, from: bookingSource() }),
      });

      if (response.ok) {
        const booked = bookedDemoSchema.parse(await response.json());
        saveBookedDemo(booked);

        if (!booked.sample) void trackEvent("Demo Booked", { from: bookingSource() });

        // Stay in the loading state until the next page replaces the modal.
        router.replace(DEMO_SCHEDULED_PATH);

        return;
      }

      const failure = bookingErrorSchema.parse(await response.json());

      if (failure.code === "slot_taken") {
        backToTimes(SLOT_TAKEN);
        setDay(null);
        void loadSlots();
      } else if (failure.code === "rate_limited") {
        setMessage(RATE_LIMITED);
      } else {
        setFieldErrors(failure.fields ?? {});
        setMessage(failure.fields ? null : UNAVAILABLE);
      }
    } catch (error) {
      console.error("Demo booking failed:", error);
      setMessage(UNAVAILABLE);
    }

    setIsScheduling(false);
  };

  return (
    <Dialog open onOpenChange={(open) => !open && close()}>
      <DialogContent
        aria-describedby={undefined}
        overlayClassName="bg-[#17211c]/50"
        className={cn(
          "max-sm:[&>button]:bg-[#fffdf8] [&>button]:top-6 sm:[&>button]:right-5 block w-[calc(100%-1.5rem)] max-w-[25rem] gap-0 rounded-[1.35rem] border-0 bg-transparent p-0 text-[#17211c] shadow-none transition-[max-width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
          slot && "sm:max-w-[27rem]",
          showsTimes && "sm:max-w-[47rem]",
        )}
      >
        {/* The height limit leaves room for the time zone button under the card. */}
        <div className={cn("max-h-[calc(100dvh-7rem)] overflow-y-auto overflow-x-hidden rounded-[1.35rem] bg-[#fffdf8]", paperShadow)}>
        {slot ? (
          <div className="px-5 pb-6 pt-6 duration-300 sm:px-6 animate-in fade-in-0 slide-in-from-right-4 motion-reduce:animate-none">
            <div className="mb-6 flex min-h-6 items-center gap-1.5 pr-8">
              <button
                type="button"
                onClick={() => backToTimes(null)}
                disabled={isScheduling}
                aria-label="Back to times"
                className="-my-1.5 -ml-2 grid h-9 w-9 shrink-0 place-items-center rounded-lg text-[#4e584f] transition-colors hover:bg-[#f3ede2] hover:text-[#17211c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857] disabled:opacity-40"
              >
                <ArrowLeft aria-hidden size={18} />
              </button>
              <DialogTitle className="flex flex-wrap items-baseline gap-x-2 text-base font-semibold leading-6 tracking-[-0.01em] text-[#17211c]">
                {formatShortDay(slot, timeZone)}
                <span className="whitespace-nowrap text-sm font-normal tracking-normal text-[#4e584f]">
                  {formatTimeRange(slot, slotEnd(slot), timeZone)} {zoneAbbreviation(timeZone, slot)}
                </span>
              </DialogTitle>
            </div>
            <DemoDetailsForm
              details={details}
              onChange={setDetails}
              onSubmit={() => void schedule()}
              isScheduling={isScheduling}
              serverErrors={fieldErrors}
              message={message}
            />
          </div>
        ) : (
          <div className="sm:flex">
            <div className="w-full shrink-0 px-5 pb-5 pt-6 sm:w-[25rem] sm:px-6 sm:pb-6">
              <div className="mb-5 flex h-6 items-center gap-3 pr-8">
                <Image src="/icons/google-meet.webp" alt="Google Meet" width={30} height={24} unoptimized />
                <DialogTitle className="text-lg font-semibold leading-tight tracking-[-0.01em] text-[#17211c]">
                  Book a demo with Matt
                </DialogTitle>
              </div>
              <DayGrid now={now} timeZone={timeZone} openDays={openDays} selected={day} onSelect={(next) => {
                setDay(next);
                setMessage(null);
              }} />
              <div className="mt-4 empty:hidden">
                                {message ? (
                  <p role="alert" className="text-[13px] text-[#b42318]">
                    {message}
                  </p>
                ) : null}
                {loadFailed ? (
                  <p role="alert" className="text-[13px] text-[#4e584f]">
                    Times didn&apos;t load.{" "}
                    <button type="button" onClick={() => void loadSlots()} className="font-medium text-[#047857] underline underline-offset-2">
                      Retry
                    </button>{" "}
                    or{" "}
                    <a href={CALENDLY_DEMO_URL} className="font-medium text-[#047857] underline underline-offset-2">
                      use Calendly
                    </a>
                  </p>
                ) : null}
              </div>
            </div>
            {showsTimes && day ? (
              <div
                ref={timesRef}
                className="flex w-full shrink-0 flex-col bg-[#f6f1e9] px-5 pb-5 pt-5 duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] animate-in fade-in-0 slide-in-from-bottom-4 motion-reduce:animate-none sm:w-[22rem] sm:px-6 sm:pb-6 sm:pt-6 sm:slide-in-from-bottom-0 sm:slide-in-from-right-10"
              >
                <h3 className="mb-4 pr-8 text-[15px] font-semibold leading-6 sm:mb-5">{formatShortDay(dayFromKey(day), "UTC")}</h3>
                <div key={day} className="grid flex-1 auto-rows-fr grid-cols-4 gap-1.5 duration-200 animate-in fade-in-0 motion-reduce:animate-none">
                  {daySlots(day).map((start) => (
                    <button
                      key={start.toISOString()}
                      type="button"
                      disabled={!openTimes.has(start.getTime())}
                      onClick={() => {
                        setSlot(start);
                        setMessage(null);
                      }}
                      className="min-h-12 whitespace-nowrap rounded-xl border border-[#ded7ca] bg-white text-[13px] font-medium tabular-nums text-[#17211c] transition-colors hover:border-[#047857] hover:bg-[#047857] hover:text-[#fffdf8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857] focus-visible:ring-offset-2 focus-visible:ring-offset-[#f6f1e9] disabled:pointer-events-none disabled:border-transparent disabled:bg-transparent disabled:font-normal disabled:text-[#a79f8e]"
                    >
                      {formatTime(start, timeZone)}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        )}
        </div>
        {showsTimes ? (
          <div className="absolute right-0 top-full mt-3 duration-300 animate-in fade-in-0 motion-reduce:animate-none">
            <TimeZoneSelect value={timeZone} onChange={changeTimeZone} now={now} />
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

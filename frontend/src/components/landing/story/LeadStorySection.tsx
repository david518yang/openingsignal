"use client";

import { cn } from "@/lib/utils";
import { useEffect, useRef, useState } from "react";
import { LEAD_TIMES } from "../leadTimes";
import Storefront from "./Storefront";
import StoryLeadRecord from "./StoryLeadRecord";
import { STORY_STEPS } from "./storySteps";

/** The track starts a little before the median first filing. */
const TRACK_DAYS = LEAD_TIMES.businessFiling + 8;

const DESKTOP_QUERY = "(min-width: 1024px)";

function trackPosition(daysOut: number) {
  return `${(1 - daysOut / TRACK_DAYS) * 100}%`;
}

/**
 * Returns the step that crosses the reading line. The line is mid-screen on
 * desktop. On phones the scene is pinned to the top half, so the line sits in
 * the lower part where the text is.
 */
function useActiveStep() {
  const listRef = useRef<HTMLOListElement | null>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const list = listRef.current;

    if (!list) return;

    const steps = Array.from(list.children);
    const desktop = window.matchMedia(DESKTOP_QUERY);
    let observer: IntersectionObserver | null = null;

    const observe = () => {
      observer?.disconnect();
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              setActive(steps.indexOf(entry.target));
            }
          }
        },
        { rootMargin: desktop.matches ? "-50% 0px -49% 0px" : "-76% 0px -23% 0px" },
      );

      for (const step of steps) observer.observe(step);
    };

    observe();
    desktop.addEventListener("change", observe);

    return () => {
      observer?.disconnect();
      desktop.removeEventListener("change", observe);
    };
  }, []);

  return { active, listRef };
}

function TimeTrack({ active }: { active: number }) {
  return (
    <div className="bg-[#17211c] px-5 pb-3 pt-2.5 text-[#f6f1e9]">
      <p className="text-[13px] font-semibold tabular-nums sm:text-sm">{STORY_STEPS[active].timeLabel}</p>
      <div className="relative mt-2 h-3" aria-hidden="true">
        <div className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-white/20" />
        <div
          className="absolute left-0 top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-[#10b981] transition-[width] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none"
          style={{ width: trackPosition(STORY_STEPS[active].daysOut) }}
        />
        {STORY_STEPS.map((step, index) => (
          <span
            key={step.id}
            className={cn(
              "absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full transition-all duration-500 motion-reduce:transition-none",
              index === active ? "h-3 w-3 bg-[#34d399]" : "h-1.5 w-1.5",
              index < active && "bg-[#10b981]",
              index > active && "bg-[#8d968f]",
            )}
            style={{ left: trackPosition(step.daysOut) }}
          />
        ))}
      </div>
    </div>
  );
}

export default function LeadStorySection() {
  const { active, listRef } = useActiveStep();

  return (
    <section className="px-3 pt-10 sm:px-6 sm:pt-16 lg:px-10 xl:px-14" aria-labelledby="lead-story-heading">
      <div className="mx-auto max-w-[1240px]">
        <h2
          id="lead-story-heading"
          className="mx-auto max-w-[19ch] text-balance text-center text-[2rem] font-semibold leading-[1.06] text-[#17211c] sm:text-5xl"
        >
          Watch a restaurant become a lead before it exists.
        </h2>
        <p className="mx-auto mt-4 max-w-[52ch] text-balance text-center text-base leading-relaxed text-[#4e584f] sm:text-lg">
          Keep scrolling. This is one storefront, from the first filing to opening night.
        </p>

        <div className="mt-8 lg:mt-4 lg:grid lg:grid-cols-12 lg:gap-14">
          <div className="sticky top-[7.25rem] z-10 self-start bg-[#f6f1e9] pb-2 pt-1 lg:top-[7.75rem] lg:order-2 lg:col-span-7 lg:bg-transparent lg:py-0">
            <div className="overflow-hidden rounded-[1.35rem] border border-[#ded7ca] shadow-[0_24px_60px_rgba(36,42,38,0.14)]">
              <div className="relative h-[22svh] min-h-[7.5rem] lg:h-[min(28rem,calc(100svh-27.5rem))] lg:min-h-[11rem]">
                <Storefront stage={active} />
              </div>
              <TimeTrack active={active} />
              <StoryLeadRecord stage={active} />
            </div>
            <p className="mt-2 text-center text-xs text-[#6b6f65]">Example lead. Kozo is not a real restaurant.</p>
          </div>

          <ol ref={listRef} className="lg:order-1 lg:col-span-5 lg:pb-[14vh]">
            {STORY_STEPS.map((step, index) => (
              <li
                key={step.id}
                className={cn(
                  "flex min-h-[46svh] flex-col justify-center px-2 transition-opacity duration-500 motion-reduce:transition-none sm:px-6 lg:min-h-[72vh] lg:px-0",
                  index === active ? "opacity-100" : "lg:opacity-30",
                )}
              >
                <h3 className="max-w-[17ch] text-balance text-2xl font-semibold leading-[1.12] text-[#17211c] sm:text-3xl lg:text-[2.35rem]">
                  {step.title}
                </h3>
                <p className="mt-3 max-w-[44ch] text-pretty text-base leading-relaxed text-[#4e584f] sm:mt-4 sm:text-lg">
                  {step.body}
                </p>
              </li>
            ))}
          </ol>
        </div>

        <p className="mx-auto mt-4 max-w-[68ch] text-pretty text-center text-[13px] leading-relaxed text-[#6b6f65]">
          Times are medians for restaurants that opened between August and December 2026 and had that record first.
          Not every restaurant files every record, and some show up later.
        </p>
      </div>
    </section>
  );
}

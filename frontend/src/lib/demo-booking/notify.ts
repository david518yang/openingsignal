import "server-only";

import { render } from "@react-email/components";
import DemoBookedHost from "@/emails/demo-booked-host";
import DemoConfirmation from "@/emails/demo-confirmation";
import { recordMarketingLeadEvent } from "@/lib/marketing-events";
import { getResendClient } from "@/lib/resend";
import type { BookingRequest } from "./contract";
import type { DemoEvent } from "./google-calendar";
import { formatDay, formatTime, formatTimeRange, HOST_SCHEDULE } from "./schedule";
import { DEMO_BOOKED_EVENT } from "./server";
import { zoneAbbreviation } from "./time-zones";

const MATT_EMAIL = "matt@openingsignal.com";

function describeTime(start: Date, end: Date, timeZone: string) {
  return {
    day: formatDay(start, timeZone),
    time: `${formatTimeRange(start, end, timeZone)} ${zoneAbbreviation(timeZone, start)}`,
  };
}

/** Emails the guest and Matt. True when the guest's email went out. */
export async function sendDemoEmails(
  request: BookingRequest,
  start: Date,
  end: Date,
  event: DemoEvent,
): Promise<boolean> {
  const resend = getResendClient();

  if (!resend) {
    console.error("Demo emails skipped: RESEND_API_KEY is not set");

    return false;
  }

  const from = process.env.RESEND_FROM_EMAIL || "OpeningSignal <onboarding@resend.dev>";
  const guestTime = describeTime(start, end, request.timeZone);
  const hostTime = describeTime(start, end, HOST_SCHEDULE.timeZone);
  const host = process.env.DEMO_HOST_EMAIL || MATT_EMAIL;

  // Rendered here, like the site's other emails: Resend's own `react` option fails in this build.
  const [guestHtml, hostHtml] = await Promise.all([
    render(DemoConfirmation({ name: request.name, ...guestTime, meetUrl: event.meetUrl })),
    render(
      DemoBookedHost({
        name: request.name,
        email: request.email,
        territory: request.territory,
        from: request.from,
        ...hostTime,
        meetUrl: event.meetUrl,
        calendarUrl: event.calendarUrl,
      }),
    ),
  ]);

  const [guestResult, hostResult] = await Promise.allSettled([
    resend.emails.send({
      from,
      to: request.email,
      replyTo: host,
      subject: `Your OpeningSignal demo: ${guestTime.day} at ${formatTime(start, request.timeZone)}`,
      html: guestHtml,
    }),
    resend.emails.send({
      from,
      to: host,
      replyTo: request.email,
      subject: `New demo: ${request.name}, ${hostTime.day} at ${formatTime(start, HOST_SCHEDULE.timeZone)}`,
      html: hostHtml,
    }),
  ]);

  const failed = (result: typeof guestResult) =>
    result.status === "rejected" || Boolean(result.value.error);

  if (failed(guestResult)) console.error("Demo confirmation email failed:", guestResult);

  if (failed(hostResult)) console.error("Demo email to Matt failed:", hostResult);

  return !failed(guestResult);
}

/** Stores the booking and syncs the contact to HubSpot. */
export async function recordDemoBooking(request: BookingRequest, start: Date): Promise<void> {
  const landing = new URL(request.from, "https://www.openingsignal.com");

  await recordMarketingLeadEvent({
    eventType: DEMO_BOOKED_EVENT,
    source: landing.searchParams.get("utm_source") ?? "website",
    email: request.email,
    name: request.name,
    pagePath: landing.pathname,
    plan: landing.searchParams.get("plan"),
    intent: "demo",
    metadata: {
      start: start.toISOString(),
      territory: request.territory,
      query: landing.search,
    },
  });
}

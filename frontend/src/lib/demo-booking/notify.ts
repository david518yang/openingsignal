import "server-only";

import { render } from "@react-email/components";
import DemoBookedHost from "@/emails/demo-booked-host";
import DemoConfirmation from "@/emails/demo-confirmation";
import { recordMarketingLeadEvent } from "@/lib/marketing-events";
import { CALENDAR_ICON_ATTACHMENT, MEET_ICON_ATTACHMENT } from "@/emails/google-icons";
import { getResendClient } from "@/lib/resend";
import { getSalesHubSpot } from "@/lib/hubspot";
import type { BookingRequest } from "./contract";
import { eventUrlFor, type DemoEvent } from "./google-calendar";
import { buildInviteFile } from "./invite-file";
import { formatDay, formatTime, formatTimeRange, HOST_SCHEDULE } from "./schedule";
import { DEMO_BOOKED_EVENT } from "./server";
import { zoneAbbreviation } from "./time-zones";

const MATT_NAME = "Matt Martel";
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
  acceptUrl: string,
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

  const attachments = event.meetUrl
    ? [CALENDAR_ICON_ATTACHMENT, MEET_ICON_ATTACHMENT]
    : [CALENDAR_ICON_ATTACHMENT];

  const inviteFile = buildInviteFile({
    uid: event.uid,
    title: event.title,
    description: event.meetUrl ? `Join with Google Meet: ${event.meetUrl}` : "",
    start,
    end,
    location: event.meetUrl,
    host: { name: MATT_NAME, email: host },
    guest: { name: request.name, email: request.email },
  });

  // Rendered here, like the site's other emails: Resend's own `react` option fails in this build.
  const [guestHtml, hostHtml] = await Promise.all([
    render(DemoConfirmation({ name: request.name, ...guestTime, meetUrl: event.meetUrl, acceptUrl })),
    render(
      DemoBookedHost({
        name: request.name,
        email: request.email,
        territory: request.territory,
        from: request.from,
        ...hostTime,
        meetUrl: event.meetUrl,
        calendarUrl: eventUrlFor(event.id, host),
      }),
    ),
  ]);

  const [guestResult, hostResult] = await Promise.allSettled([
    resend.emails.send({
      // From Matt, so the guest sees a person and a reply reaches him.
      from: `${MATT_NAME} <${host}>`,
      to: request.email,
      replyTo: host,
      subject: `OpeningSignal Demo : ${guestTime.day} at ${formatTime(start, request.timeZone)}`,
      html: guestHtml,
      attachments: [
        ...attachments,
        {
          filename: "invite.ics",
          content: Buffer.from(inviteFile).toString("base64"),
          contentType: "text/calendar; charset=utf-8; method=REQUEST",
        },
      ],
    }),
    resend.emails.send({
      from,
      to: host,
      replyTo: request.email,
      subject: `New demo: ${request.name}, ${hostTime.day} at ${formatTime(start, HOST_SCHEDULE.timeZone)}`,
      html: hostHtml,
      attachments,
    }),
  ]);

  const failed = (result: typeof guestResult) =>
    result.status === "rejected" || Boolean(result.value.error);

  if (failed(guestResult)) console.error("Demo confirmation email failed:", guestResult);

  if (failed(hostResult)) console.error("Demo email to Matt failed:", hostResult);

  return !failed(guestResult);
}

/** Stores the booking, then saves the guest and the meeting in our sales HubSpot. */
export async function recordDemoBooking(
  request: BookingRequest,
  start: Date,
  end: Date,
  event: DemoEvent,
): Promise<void> {
  const landing = new URL(request.from, "https://www.openingsignal.com");

  const { hubspot: contact } = await recordMarketingLeadEvent({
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

  if (contact.status !== "synced" || !contact.contactId) {
    const reason = contact.status === "synced" ? "no contact ID" : contact.reason;

    console.error(`Demo not sent to HubSpot: ${reason}`);

    return;
  }

  await getSalesHubSpot()?.logMeeting({
    contactId: contact.contactId,
    title: event.title,
    notes: `Sales territory: ${request.territory}\nBooked from: ${request.from}`,
    start,
    end,
    location: event.meetUrl,
  });
}

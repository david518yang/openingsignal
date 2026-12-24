import { createHash } from "node:crypto";
import { z } from "zod";
import { HOST_SCHEDULE, slotEnd, type TimeRange } from "./schedule";

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const CALENDAR_URL = "https://www.googleapis.com/calendar/v3";
const REQUEST_TIMEOUT_MS = 10_000;
const MEET_POLL_ATTEMPTS = 5;
const MAX_REUSED_IDS = 5;

export const CALENDAR_SCOPES = [
  "https://www.googleapis.com/auth/calendar.freebusy",
  "https://www.googleapis.com/auth/calendar.events.owned",
];

export type DemoGuest = { name: string; email: string; territory: string };

export type DemoEvent = { id: string; uid: string; title: string; meetUrl: string | null };

const demoTitle = (guest: DemoGuest) => `OpeningSignal demo: ${guest.name} and Matt`;

export interface DemoCalendar {
  busy(range: TimeRange): Promise<TimeRange[]>;
  /** Null when another booking already holds this slot. */
  book(start: Date, guest: DemoGuest): Promise<DemoEvent | null>;
  /** Sets the guest's reply to Yes. Does nothing if the demo is canceled or they are not on it. */
  accept(eventId: string, email: string): Promise<void>;
}

export type GoogleCredentials = {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  calendarId: string;
};

const tokenSchema = z.object({ access_token: z.string() });

const busySchema = z.object({
  calendars: z.record(
    z.string(),
    z.object({
      busy: z.array(z.object({ start: z.string(), end: z.string() })).default([]),
      errors: z.array(z.object({ reason: z.string() })).default([]),
    }),
  ),
});

const eventSchema = z.object({
  id: z.string(),
  iCalUID: z.string().optional(),
  status: z.string().optional(),
  hangoutLink: z.string().optional(),
  start: z.object({ dateTime: z.string().optional() }).optional(),
  // Google replaces the whole list on a change, so every field must survive the round trip.
  attendees: z
    .array(z.object({ email: z.string().optional(), responseStatus: z.string().optional() }).passthrough())
    .default([]),
});

type GoogleEvent = z.infer<typeof eventSchema>;

/**
 * One event ID per slot, so two people who submit at the same moment collide
 * in Google (409) instead of both booking. `attempt` moves on when the ID
 * belongs to a canceled or moved demo.
 */
export function slotEventId(start: Date, attempt: number): string {
  return createHash("sha256").update(`demo:${start.toISOString()}:${attempt}`).digest("hex").slice(0, 40);
}

/**
 * Opens the event on one person's own calendar. A plain event link opens in the browser's
 * default Google account and fails there, so Google's account chooser picks `email` first,
 * or asks for that sign-in.
 */
export function eventUrlFor(eventId: string, email: string): string {
  const eid = Buffer.from(`${eventId} ${email}`).toString("base64").replace(/=+$/, "");

  const event = `https://calendar.google.com/calendar/event?${new URLSearchParams({ eid, authuser: email })}`;

  return `https://accounts.google.com/AccountChooser?${new URLSearchParams({ Email: email, continue: event })}`;
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function createGoogleCalendar(
  credentials: GoogleCredentials,
  request: typeof fetch = fetch,
  pause: (ms: number) => Promise<void> = wait,
): DemoCalendar {
  const events = `${CALENDAR_URL}/calendars/${encodeURIComponent(credentials.calendarId)}/events`;

  async function accessToken(): Promise<string> {
    const response = await request(TOKEN_URL, {
      method: "POST",
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      body: new URLSearchParams({
        grant_type: "refresh_token",
        client_id: credentials.clientId,
        client_secret: credentials.clientSecret,
        refresh_token: credentials.refreshToken,
      }),
    });

    if (!response.ok) throw new Error(`Google token refresh failed (${response.status})`);

    return tokenSchema.parse(await response.json()).access_token;
  }

  async function call(
    token: string,
    url: string,
    body?: string,
    method = body ? "POST" : "GET",
  ): Promise<Response> {
    return request(url, {
      method,
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body,
    });
  }

  async function readEvent(token: string, id: string): Promise<GoogleEvent> {
    const response = await call(token, `${events}/${id}`);

    if (!response.ok) throw new Error(`Google event read failed (${response.status})`);

    return eventSchema.parse(await response.json());
  }

  /** Google makes the Meet room after the event, usually within a second. */
  async function withMeetLink(token: string, created: GoogleEvent, title: string): Promise<DemoEvent> {
    let event = created;

    for (let attempt = 0; !event.hangoutLink && attempt < MEET_POLL_ATTEMPTS; attempt++) {
      await pause(400);

      try {
        event = await readEvent(token, created.id);
      } catch (error) {
        // The demo is already booked; a slow Meet link must not fail it.
        console.error("Meet link read failed:", error);
      }
    }

    return {
      id: created.id,
      uid: created.iCalUID ?? `${created.id}@google.com`,
      title,
      meetUrl: event.hangoutLink ?? null,
    };
  }

  return {
    async busy(range) {
      const response = await call(
        await accessToken(),
        `${CALENDAR_URL}/freeBusy`,
        JSON.stringify({
          timeMin: range.start.toISOString(),
          timeMax: range.end.toISOString(),
          items: [{ id: credentials.calendarId }],
        }),
      );

      if (!response.ok) throw new Error(`Google free/busy failed (${response.status})`);

      const calendars = Object.values(busySchema.parse(await response.json()).calendars);
      const failure = calendars.flatMap((calendar) => calendar.errors)[0];

      // An unreadable calendar comes back as empty. Never treat that as free.
      if (failure || calendars.length === 0) {
        throw new Error(`Google free/busy unreadable: ${failure?.reason ?? "no calendar"}`);
      }

      return calendars.flatMap((calendar) =>
        calendar.busy.map((range) => ({ start: new Date(range.start), end: new Date(range.end) })),
      );
    },

    async book(start, guest) {
      const token = await accessToken();

      for (let attempt = 0; attempt < MAX_REUSED_IDS; attempt++) {
        const id = slotEventId(start, attempt);

        // Google stays silent here: our own email carries the invitation (see invite-file.ts).
        const response = await call(
          token,
          `${events}?conferenceDataVersion=1&sendUpdates=none`,
          JSON.stringify({
            id,
            summary: demoTitle(guest),
            description: `Sales territory: ${guest.territory}`,
            start: { dateTime: start.toISOString(), timeZone: HOST_SCHEDULE.timeZone },
            end: { dateTime: slotEnd(start).toISOString(), timeZone: HOST_SCHEDULE.timeZone },
            attendees: [{ email: guest.email, displayName: guest.name }],
            conferenceData: {
              createRequest: { requestId: id, conferenceSolutionKey: { type: "hangoutsMeet" } },
            },
          }),
        );

        if (response.ok) {
          return withMeetLink(token, eventSchema.parse(await response.json()), demoTitle(guest));
        }

        if (response.status !== 409) throw new Error(`Google event create failed (${response.status})`);

        const existing = await readEvent(token, id);
        const holdsSlot = Date.parse(existing.start?.dateTime ?? "") === start.getTime();

        if (existing.status !== "cancelled" && holdsSlot) return null;
      }

      return null;
    },

    async accept(eventId, email) {
      const token = await accessToken();
      const event = await readEvent(token, eventId);
      const isGuest = (address?: string) => address?.toLowerCase() === email.toLowerCase();
      const guest = event.attendees.find((attendee) => isGuest(attendee.email));

      if (event.status === "cancelled" || !guest || guest.responseStatus === "accepted") return;

      const attendees = event.attendees.map((attendee) =>
        isGuest(attendee.email) ? { ...attendee, responseStatus: "accepted" } : attendee,
      );

      const response = await call(
        token,
        `${events}/${eventId}?conferenceDataVersion=1&sendUpdates=none`,
        JSON.stringify({ attendees }),
        "PATCH",
      );

      if (!response.ok) throw new Error(`Google invite accept failed (${response.status})`);
    },
  };
}

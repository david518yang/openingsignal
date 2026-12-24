import { z } from "zod";
import { DEMO_TIME_ZONES } from "./time-zones";

const ZONE_IDS = DEMO_TIME_ZONES.map((zone) => zone.id);
const line = (max: number) => z.string().trim().max(max).transform((text) => text.replace(/\s+/g, " "));

export const availabilitySchema = z.object({ slots: z.array(z.iso.datetime()) });

export const bookingRequestSchema = z.object({
  start: z.iso.datetime(),
  timeZone: z.enum(ZONE_IDS),
  name: line(80).pipe(z.string().min(1, "Enter your name.")),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(200)
    .pipe(z.email("Enter an email like name@company.com.")),
  territory: line(300).pipe(z.string().min(1, "Enter a city or ZIP code.")),
  /** Path and query the visitor booked from, for attribution. */
  from: z.string().max(500).default("/demo"),
  /** Hidden field. People leave it empty; form bots fill it in. */
  website: z.string().max(200).default(""),
});

export type BookingRequest = z.infer<typeof bookingRequestSchema>;

export const bookedDemoSchema = z.object({
  start: z.iso.datetime(),
  end: z.iso.datetime(),
  timeZone: z.enum(ZONE_IDS),
  email: z.string(),
  meetUrl: z.url().nullable(),
  emailSent: z.boolean(),
  /** True outside production when no calendar is connected: nothing was booked. */
  sample: z.boolean(),
});

export type BookedDemo = z.infer<typeof bookedDemoSchema>;

export const bookingErrorSchema = z.object({
  code: z.enum(["invalid", "slot_taken", "rate_limited", "unavailable"]),
  fields: z.partialRecord(z.enum(["name", "email", "territory"]), z.string()).optional(),
});

export type BookingErrorBody = z.infer<typeof bookingErrorSchema>;

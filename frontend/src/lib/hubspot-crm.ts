import { z } from "zod";

const OBJECTS_URL = "https://api.hubapi.com/crm/v3/objects";
const REQUEST_TIMEOUT_MS = 8_000;

/** HubSpot's own ID for "this meeting belongs to this contact". */
const MEETING_TO_CONTACT = 200;

export type HubSpotContactInput = {
  email: string;
  name?: string | null;
  companyName?: string | null;
  phone?: string | null;
};

export type HubSpotMeeting = {
  contactId: string;
  title: string;
  /** Plain text. */
  notes: string;
  start: Date;
  end: Date;
  location: string | null;
};

const createdSchema = z.object({ id: z.string() });

const contactSchema = createdSchema.extend({
  properties: z.record(z.string(), z.string().nullable()),
});

type Contact = z.infer<typeof contactSchema>;

/** A HubSpot property name and its value. */
type ContactField = [string, string];

function describeContact(input: HubSpotContactInput): ContactField[] {
  const words = input.name?.trim().split(/\s+/).filter(Boolean) ?? [];
  const lastName = words.length > 1 ? words.pop() : undefined;

  const fields: ContactField[] = [
    ["firstname", words.join(" ")],
    ["lastname", lastName ?? ""],
    ["company", input.companyName?.trim() ?? ""],
    ["phone", input.phone?.trim() ?? ""],
  ];

  return fields.filter(([, value]) => value);
}

const escapeHtml = (text: string) =>
  text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

export function createHubSpotCrm(token: string, request: typeof fetch = fetch) {
  async function call(path: string, method: "GET" | "POST" | "PATCH", body?: string) {
    return request(`${OBJECTS_URL}${path}`, {
      method,
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body,
    });
  }

  async function fail(action: string, response: Response): Promise<never> {
    const detail = await response.text().catch(() => "");

    throw new Error(`HubSpot ${action} failed (${response.status}): ${detail.slice(0, 300)}`);
  }

  async function findContact(email: string): Promise<Contact | null> {
    const query = new URLSearchParams({
      idProperty: "email",
      properties: "firstname,lastname,company,phone",
    });

    const response = await call(`/contacts/${encodeURIComponent(email)}?${query}`, "GET");

    if (response.status === 404) return null;

    if (!response.ok) return fail("contact read", response);

    return contactSchema.parse(await response.json());
  }

  /** Fills blanks only. What sales typed, and the lifecycle stage, stay as they are. */
  async function fillBlanks(contact: Contact, fields: ContactField[]): Promise<string> {
    const blanks = fields.filter(([field]) => !contact.properties[field]);

    if (blanks.length === 0) return contact.id;

    const body = JSON.stringify({ properties: Object.fromEntries(blanks) });
    const response = await call(`/contacts/${contact.id}`, "PATCH", body);

    return response.ok ? contact.id : fail("contact update", response);
  }

  return {
    /** Creates the contact as a lead, or completes the one with this email. Returns its ID. */
    async saveContact(input: HubSpotContactInput): Promise<string> {
      const fields = describeContact(input);
      const existing = await findContact(input.email);

      if (existing) return fillBlanks(existing, fields);

      const response = await call(
        "/contacts",
        "POST",
        JSON.stringify({
          properties: { ...Object.fromEntries(fields), email: input.email, lifecyclestage: "lead" },
        }),
      );

      if (response.ok) return createdSchema.parse(await response.json()).id;

      // Another event for the same person got there first.
      const raced = response.status === 409 ? await findContact(input.email) : null;

      return raced ? fillBlanks(raced, fields) : fail("contact create", response);
    },

    /** Logs a scheduled meeting on the contact's timeline. */
    async logMeeting(meeting: HubSpotMeeting): Promise<string> {
      const response = await call(
        "/meetings",
        "POST",
        JSON.stringify({
          properties: {
            hs_timestamp: meeting.start.toISOString(),
            hs_meeting_start_time: meeting.start.toISOString(),
            hs_meeting_end_time: meeting.end.toISOString(),
            hs_meeting_title: meeting.title,
            hs_meeting_body: escapeHtml(meeting.notes).replaceAll("\n", "<br>"),
            hs_meeting_location: meeting.location ?? "",
            hs_meeting_outcome: "SCHEDULED",
          },
          associations: [
            {
              to: { id: meeting.contactId },
              types: [
                { associationCategory: "HUBSPOT_DEFINED", associationTypeId: MEETING_TO_CONTACT },
              ],
            },
          ],
        }),
      );

      if (!response.ok) return fail("meeting create", response);

      return createdSchema.parse(await response.json()).id;
    },
  };
}

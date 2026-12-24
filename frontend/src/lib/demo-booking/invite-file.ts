export type InviteFile = {
  /** Google's own ID for the event, so mail apps match this file to it. */
  uid: string;
  title: string;
  description: string;
  start: Date;
  end: Date;
  location: string | null;
  host: { name: string; email: string };
  guest: { name: string; email: string };
};

const stamp = (date: Date) => date.toISOString().replace(/[-:]|\.\d{3}/g, "");

const escapeText = (text: string) =>
  text.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n").replace(/\r/g, "");

/** Names sit inside quotes, where a quote or a control character would end the field. */
const quoteName = (name: string) => `"${name.replace(/["\x00-\x1f\x7f]/g, "")}"`;

/** Calendar lines hold 75 bytes at most; longer ones continue after a space. */
function fold(line: string): string {
  const lines: string[] = [];
  let current = "";

  for (const character of Array.from(line)) {
    if (Buffer.byteLength(current + character) > 74) {
      lines.push(current);
      current = "";
    }

    current += character;
  }

  return [...lines, current].join("\r\n ");
}

/** The calendar invitation that goes inside our own email, in place of Google's separate one. */
export function buildInviteFile(invite: InviteFile, now = new Date()): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "PRODID:-//OpeningSignal//Demo booking//EN",
    "VERSION:2.0",
    "CALSCALE:GREGORIAN",
    "METHOD:REQUEST",
    "BEGIN:VEVENT",
    `UID:${invite.uid}`,
    `DTSTAMP:${stamp(now)}`,
    `DTSTART:${stamp(invite.start)}`,
    `DTEND:${stamp(invite.end)}`,
    `SUMMARY:${escapeText(invite.title)}`,
    `DESCRIPTION:${escapeText(invite.description)}`,
    ...(invite.location ? [`LOCATION:${escapeText(invite.location)}`] : []),
    `ORGANIZER;CN=${quoteName(invite.host.name)}:mailto:${invite.host.email}`,
    `ATTENDEE;CUTYPE=INDIVIDUAL;ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=TRUE;CN=${quoteName(invite.guest.name)}:mailto:${invite.guest.email}`,
    "SEQUENCE:0",
    "STATUS:CONFIRMED",
    "TRANSP:OPAQUE",
    "END:VEVENT",
    "END:VCALENDAR",
  ];

  return `${lines.map(fold).join("\r\n")}\r\n`;
}

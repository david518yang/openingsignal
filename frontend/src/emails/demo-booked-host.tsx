import React from "react";
import { shortMeetUrl } from "@/lib/demo-booking/meet-url";
import { Body, Button, Container, Head, Html, Link, Preview, Text } from "@react-email/components";
import { anchor, body, button, container, day as dayStyle, meetLink, paragraph, time as timeStyle } from "./demo-styles";

export interface DemoBookedHostProps {
  name?: string;
  email?: string;
  territory?: string;
  /** Path and query the guest booked from. */
  from?: string;
  day?: string;
  time?: string;
  meetUrl?: string | null;
  calendarUrl?: string | null;
}

export default function DemoBookedHost({
  name = "Dana Ortiz",
  email = "dana@example.com",
  territory = "90026, 90039",
  from = "/pricing?plan=regional",
  day = "Tuesday, December 29",
  time = "10:30 – 11:00 AM PST",
  meetUrl = "https://meet.google.com/abc-defg-hij",
  calendarUrl = "https://calendar.google.com",
}: DemoBookedHostProps) {
  return (
    <Html lang="en">
      <Head />
      <Preview>{`${name}, ${territory}`}</Preview>
      <Body style={body}>
        <Container style={container}>
          <Text style={dayStyle}>{name}</Text>
          <Text style={{ ...timeStyle, margin: "4px 0 0" }}>
            <Link href={`mailto:${email}`} style={anchor}>
              {email}
            </Link>
          </Text>
          <Text style={{ ...paragraph, color: "#17211c", margin: "20px 0 0" }}>
            {day}, {time}
          </Text>
          <Text style={{ ...paragraph, margin: "4px 0 0" }}>Sells in {territory}</Text>
          <Text style={{ ...paragraph, margin: "4px 0 24px" }}>Booked from {from}</Text>
          {calendarUrl ? (
            <Button href={calendarUrl} style={button}>
              Open in Google Calendar
            </Button>
          ) : null}
          {meetUrl ? (
            <Text style={meetLink}>
              <Link href={meetUrl} style={anchor}>
                {shortMeetUrl(meetUrl)}
              </Link>
            </Text>
          ) : null}
        </Container>
      </Body>
    </Html>
  );
}

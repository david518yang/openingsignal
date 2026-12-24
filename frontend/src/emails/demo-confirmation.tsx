import React from "react";
import { shortMeetUrl } from "@/lib/demo-booking/meet-url";
import { Body, Button, Container, Head, Html, Link, Preview, Text } from "@react-email/components";
import { anchor, body, button, container, day as dayStyle, meetLink, paragraph, time as timeStyle } from "./demo-styles";

export interface DemoConfirmationProps {
  name?: string;
  day?: string;
  time?: string;
  meetUrl?: string | null;
}

export default function DemoConfirmation({
  name = "Dana Ortiz",
  day = "Tuesday, December 29",
  time = "10:30 – 11:00 AM PST",
  meetUrl = "https://meet.google.com/abc-defg-hij",
}: DemoConfirmationProps) {
  return (
    <Html lang="en">
      <Head />
      <Preview>{`${day}, ${time}`}</Preview>
      <Body style={body}>
        <Container style={container}>
          <Text style={paragraph}>Hi {name.split(" ")[0]}, your demo is booked.</Text>
          <Text style={dayStyle}>{day}</Text>
          <Text style={timeStyle}>{time}</Text>
          {meetUrl ? (
            <>
              <Button href={meetUrl} style={button}>
                Join Google Meet
              </Button>
              <Text style={meetLink}>
                <Link href={meetUrl} style={anchor}>
                  {shortMeetUrl(meetUrl)}
                </Link>
              </Text>
            </>
          ) : (
            <Text style={paragraph}>The Google Meet link is in your calendar invite.</Text>
          )}
          <Text style={{ ...paragraph, margin: "28px 0 0" }}>
            I&apos;ll show you what is opening in your territory and how to reach the owners. If the
            time stops working, reply to this email.
          </Text>
          <Text style={{ ...paragraph, color: "#17211c", margin: "16px 0 0" }}>Matt</Text>
        </Container>
      </Body>
    </Html>
  );
}

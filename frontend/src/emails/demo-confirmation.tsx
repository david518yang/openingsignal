import React from "react";
import { Body, Container, Head, Html, Preview, Text } from "@react-email/components";
import { DemoButtons } from "./demo-buttons";
import { body, container, day as dayStyle, paragraph, time as timeStyle } from "./demo-styles";

export interface DemoConfirmationProps {
  name?: string;
  day?: string;
  time?: string;
  meetUrl?: string | null;
  /** Sets the guest to Yes, then opens the event in Google Calendar. */
  acceptUrl?: string;
}

export default function DemoConfirmation({
  name = "Dana Ortiz",
  day = "Tuesday, December 29",
  time = "10:30 – 11:00 AM PST",
  meetUrl = "https://meet.google.com/abc-defg-hij",
  acceptUrl = "https://www.openingsignal.com/api/demo/accept",
}: DemoConfirmationProps) {
  return (
    <Html lang="en">
      <Head />
      <Preview>{`${day}, ${time}`}</Preview>
      <Body style={body}>
        <Container style={container}>
          <Text style={{ ...paragraph, margin: "0 0 12px" }}>Hi {name.split(" ")[0]},</Text>
          <Text style={paragraph}>
            Thanks for booking a demo! I look forward to showing you OpeningSignal and figuring out
            how we can help set you up for success.
          </Text>
          <Text style={dayStyle}>{day}</Text>
          <Text style={timeStyle}>{time}</Text>
          <DemoButtons calendarLabel="Accept invitation" calendarUrl={acceptUrl} meetUrl={meetUrl} />
          {meetUrl ? null : (
            <Text style={{ ...paragraph, margin: "12px 0 0" }}>
              The Google Meet link is in your calendar invite.
            </Text>
          )}
          <Text style={{ ...paragraph, margin: "20px 0 0" }}>
            If the time stops working, reply to this email.
          </Text>
          <Text style={{ ...paragraph, color: "#17211c", margin: "16px 0 0" }}>Matt</Text>
        </Container>
      </Body>
    </Html>
  );
}

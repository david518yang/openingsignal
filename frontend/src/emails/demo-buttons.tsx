import React from "react";
import { Button, Img, Section } from "@react-email/components";
import { button, buttonIcon } from "./demo-styles";
import { CALENDAR_ICON_ID, MEET_ICON_ID } from "./google-icons";

interface DemoButtonsProps {
  calendarLabel: string;
  calendarUrl: string | null;
  meetUrl: string | null;
}

/** Google Calendar and Google Meet, side by side. They stack on a narrow phone. */
export function DemoButtons({ calendarLabel, calendarUrl, meetUrl }: DemoButtonsProps) {
  return (
    <Section>
      {calendarUrl ? (
        <Button href={calendarUrl} style={button}>
          <Img src={`cid:${CALENDAR_ICON_ID}`} alt="" width={20} height={20} style={buttonIcon} />
          {calendarLabel}
        </Button>
      ) : null}
      {meetUrl ? (
        <Button href={meetUrl} style={button}>
          <Img src={`cid:${MEET_ICON_ID}`} alt="" width={25} height={20} style={buttonIcon} />
          Join with Google Meet
        </Button>
      ) : null}
    </Section>
  );
}

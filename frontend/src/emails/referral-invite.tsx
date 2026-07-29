import React, { type CSSProperties } from "react";
import {
  Html,
  Head,
  Body,
  Container,
  Section,
  Text,
  Button,
  Link,
  Preview,
  Img,
} from "@react-email/components";

interface ReferralInviteProps {
  referrerEmail?: string;
  referralUrl?: string;
  openPixelUrl?: string;
}

const CALENDLY_URL =
  "https://calendly.com/matt-openingsignal/openingsignal-demo-remote";

export default function ReferralInvite({
  referrerEmail = "colleague@company.com",
  referralUrl = "https://www.openingsignal.com/sign-up?ref=referral",
  openPixelUrl,
}: ReferralInviteProps) {
  return (
    <Html>
      <Head />
      <Preview>
        {referrerEmail} thought OpeningSignal might be a good fit for you
      </Preview>
      <Body style={body}>
        <Container style={container}>
          <Text style={headline}>
            {referrerEmail} thought OpeningSignal might be a good fit for you!
          </Text>

          <Text style={paragraph}>
            OpeningSignal is a platform to help sales reps find the latest pre
            opening leads in their area, with updated filings, owner contacts,
            and opening analysis in one place.
          </Text>

          <Section style={ctaSection}>
            <Button href={referralUrl} style={ctaButton}>
              Sign Up to Try Free for a Month
            </Button>
          </Section>

          <Text style={footer}>
            If you have any questions, feel free to reach out to{" "}
            <Link href="mailto:matt@openingsignal.com" style={link}>
              matt@openingsignal.com
            </Link>{" "}
            or book a meeting with me{" "}
            <Link href={CALENDLY_URL} style={link}>
              here
            </Link>
            .
          </Text>

          {openPixelUrl ? (
            <Img
              src={openPixelUrl}
              width="1"
              height="1"
              alt=""
              style={{ display: "none", width: 1, height: 1 }}
            />
          ) : null}
        </Container>
      </Body>
    </Html>
  );
}

const body: CSSProperties = {
  backgroundColor: "#f1f5f9",
  fontFamily:
    "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
  margin: 0,
  padding: 0,
};

const container: CSSProperties = {
  backgroundColor: "#ffffff",
  borderRadius: 12,
  margin: "40px auto",
  maxWidth: 560,
  overflow: "hidden",
  padding: "36px 0 32px",
};

const headline: CSSProperties = {
  fontSize: 22,
  fontWeight: 700,
  color: "#0f172a",
  textAlign: "center" as const,
  padding: "0 28px",
  margin: "0 0 16px",
  lineHeight: "1.35",
};

const paragraph: CSSProperties = {
  fontSize: 15,
  lineHeight: "1.65",
  color: "#475569",
  padding: "0 28px",
  margin: "0 0 22px",
  textAlign: "center" as const,
};

const ctaSection: CSSProperties = {
  textAlign: "center" as const,
  padding: "0 28px 8px",
};

const ctaButton: CSSProperties = {
  backgroundColor: "#059669",
  borderRadius: 8,
  color: "#ffffff",
  display: "inline-block",
  fontSize: 15,
  fontWeight: 600,
  padding: "14px 28px",
  textDecoration: "none",
};

const footer: CSSProperties = {
  fontSize: 13,
  color: "#64748b",
  textAlign: "center" as const,
  padding: "20px 28px 0",
  lineHeight: "1.6",
  margin: 0,
};

const link: CSSProperties = {
  color: "#0f172a",
  textDecoration: "underline",
};

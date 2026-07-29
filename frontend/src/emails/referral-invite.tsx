import {
  Html,
  Head,
  Body,
  Container,
  Section,
  Text,
  Button,
  Hr,
  Preview,
  Img,
} from "@react-email/components";

interface ReferralInviteProps {
  referrerName?: string;
  referralUrl?: string;
  openPixelUrl?: string;
}

export default function ReferralInvite({
  referrerName = "A colleague",
  referralUrl = "https://openingsignal.com/sign-up?ref=referral",
  openPixelUrl,
}: ReferralInviteProps) {
  return (
    <Html>
      <Head />
      <Preview>
        {referrerName} thought OpeningSignal might be a good fit for you
      </Preview>
      <Body style={body}>
        <Container style={container}>
          <Section style={wordmarkSection}>
            <Text style={wordmark}>OpeningSignal</Text>
          </Section>

          <Text style={headline}>
            {referrerName} thought OpeningSignal might be a good fit for you!
          </Text>

          <Text style={paragraph}>
            OpeningSignal helps sales teams find new restaurants before they
            open — with live leads, owner contacts, and opening timelines in one
            place.
          </Text>

          <Text style={paragraph}>
            Claim your free first month and see if it&apos;s useful for your
            territory.
          </Text>

          <Section style={ctaSection}>
            <Button href={referralUrl} style={ctaButton}>
              Claim your free first month here
            </Button>
          </Section>

          <Text style={secondary}>
            No commitment to start — you can explore the product during your free
            trial and decide from there.
          </Text>

          <Hr style={divider} />

          <Text style={footer}>
            You received this because {referrerName} thought you might find
            OpeningSignal helpful. Sign up with any email using the link above —
            the invite is tied to this referral link, not a specific address.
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

const body: React.CSSProperties = {
  backgroundColor: "#f1f5f9",
  fontFamily:
    "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
  margin: 0,
  padding: 0,
};

const container: React.CSSProperties = {
  backgroundColor: "#ffffff",
  borderRadius: 12,
  margin: "40px auto",
  maxWidth: 560,
  overflow: "hidden",
  padding: "0 0 8px",
};

const wordmarkSection: React.CSSProperties = {
  textAlign: "center" as const,
  padding: "32px 28px 0",
};

const wordmark: React.CSSProperties = {
  fontSize: 22,
  fontWeight: 700,
  color: "#0f172a",
  letterSpacing: "-0.02em",
  margin: 0,
};

const headline: React.CSSProperties = {
  fontSize: 24,
  fontWeight: 700,
  color: "#0f172a",
  textAlign: "center" as const,
  padding: "0 28px",
  margin: "20px 0 16px",
  lineHeight: "1.35",
};

const paragraph: React.CSSProperties = {
  fontSize: 15,
  lineHeight: "1.65",
  color: "#475569",
  padding: "0 28px",
  margin: "0 0 14px",
  textAlign: "center" as const,
};

const ctaSection: React.CSSProperties = {
  textAlign: "center" as const,
  padding: "10px 28px 8px",
};

const ctaButton: React.CSSProperties = {
  backgroundColor: "#059669",
  borderRadius: 8,
  color: "#ffffff",
  display: "inline-block",
  fontSize: 15,
  fontWeight: 600,
  padding: "14px 28px",
  textDecoration: "none",
};

const secondary: React.CSSProperties = {
  fontSize: 13,
  lineHeight: "1.55",
  color: "#64748b",
  padding: "0 28px",
  margin: "16px 0 8px",
  textAlign: "center" as const,
};

const divider: React.CSSProperties = {
  borderColor: "#e2e8f0",
  margin: "20px 28px 0",
};

const footer: React.CSSProperties = {
  fontSize: 12,
  color: "#94a3b8",
  textAlign: "center" as const,
  padding: "16px 28px 24px",
  lineHeight: "1.5",
};

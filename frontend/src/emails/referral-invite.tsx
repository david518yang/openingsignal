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
} from "@react-email/components";
import { Wine } from "lucide-react";

interface ReferralInviteProps {
  referrerEmail?: string;
  referralUrl?: string;
}

const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://openingsignal.com";

export default function ReferralInvite({
  referrerEmail = "colleague@company.com",
  referralUrl = "https://openingsignal.com/sign-up?ref=referral",
}: ReferralInviteProps) {
  const refToken = referralUrl.split("ref=")[1]?.split("&")[0] || "";
  const landingUrl = `${baseUrl}?ref=${refToken}`;

  return (
    <Html>
      <Head>
        <style
          dangerouslySetInnerHTML={{
            __html: `
              @media only screen and (max-width: 480px) {
                .email-container { max-width: 100% !important; margin: 0 !important; border-radius: 0 !important; }
                .desktop-map { display: none !important; }
                .mobile-section { display: table !important; width: 100% !important; }
                .feature-box { margin: 0 16px 16px !important; padding: 12px 14px !important; }
                .stats-row { padding: 0 16px 16px !important; }
                .cta-section { padding: 0 16px 24px !important; }
              }
            `,
          }}
        />
      </Head>
      <Preview>
        You&apos;ve been invited to OpeningSignal — get 50% off your first month
      </Preview>
      <Body style={body}>
        <Container style={container} className="email-container">
          {/* Logo / Wordmark */}
          <Section style={wordmarkSection}>
            <a href={landingUrl} style={wordmarkLink}>
              OpeningSignal
            </a>
          </Section>

          {/* Headline */}
          <Text style={headline}>Find new restaurants before they open</Text>

          <Text style={paragraph}>
            {referrerEmail} thinks you&apos;d love OpeningSignal and wants to
            give you <strong>50% off your first month</strong>.
          </Text>

          {/* ── Map with card floating top-right ── */}
          {/*
            background-image on a <td> is the only email-safe way to
            overlay content on an image. The card sits inside the td,
            pushed right with a two-column inner table.
          */}
          <table cellPadding={0} cellSpacing={0} width="100%" className="desktop-map">
            <tbody>
              <tr>
                <td style={mapBgCell}>
                  <table
                    cellPadding={0}
                    cellSpacing={0}
                    style={{ width: "100%" }}
                  >
                    <tbody>
                      <tr>
                        {/* Left spacer — pushes card to the right */}
                        <td className="map-spacer" style={{ width: "62%" }}>
                          &nbsp;
                        </td>
                        {/* Card column */}
                        <td className="card-col" style={cardCell}>
                          <table cellPadding={0} cellSpacing={0} style={card}>
                            <tbody>
                              {/* Header */}
                              <tr>
                                <td style={cardHeader}>
                                  <span style={cardName}>
                                    Boo&apos;s Silverlake
                                  </span>
                                  <br />
                                  <span style={cardAddress}>
                                    1411 W Sunset Blvd, Los Angeles, CA 90026
                                  </span>
                                  <div style={{ marginTop: 5 }}>
                                    <span style={badgeAmber}>Early Signal</span>{" "}
                                    <span style={badgeBlue}>New</span>{" "}
                                    <span style={badgeLicensePending}>
                                      <Wine style={{ width: 10, height: 10, display: "inline", verticalAlign: "middle", marginRight: 2 }} />
                                      Pending License
                                    </span>
                                  </div>

                                  {/* Timeline — continuous track */}
                                  <table
                                    className="card-timeline"
                                    cellPadding={0}
                                    cellSpacing={0}
                                    style={timelineTable}
                                  >
                                    <tbody>
                                      <tr>
                                        <td style={trackCellDoneFirst}>
                                          <div style={dotDone}>✓</div>
                                        </td>
                                        <td style={trackCellDone}>
                                          <div style={dotDone}>✓</div>
                                        </td>
                                        <td style={trackCellEmpty}>
                                          <div style={dotEmpty} />
                                        </td>
                                        <td style={trackCellEmptyLast}>
                                          <div style={dotEmpty} />
                                        </td>
                                      </tr>
                                      <tr>
                                        <td style={timelineLabel}>
                                          LLC
                                          <br />
                                          Filed
                                        </td>
                                        <td style={timelineLabel}>
                                          Building
                                          <br />
                                          Permit
                                        </td>
                                        <td style={timelineLabel}>
                                          Health
                                          <br />
                                          Inspection
                                        </td>
                                        <td style={timelineLabel}>
                                          Grand
                                          <br />
                                          Opening
                                        </td>
                                      </tr>
                                    </tbody>
                                  </table>
                                </td>
                              </tr>

                              {/* Details — two columns */}
                              <tr className="card-details">
                                <td style={cardDetailsCompact}>
                                  <table
                                    cellPadding={0}
                                    cellSpacing={0}
                                    style={{ width: "100%" }}
                                  >
                                    <tbody>
                                      <tr>
                                        <td
                                          style={{
                                            verticalAlign: "top",
                                            width: "50%",
                                          }}
                                        >
                                          <span style={detailLabel}>
                                            Estimated opening
                                          </span>
                                          <br />
                                          <span style={detailValue}>
                                            Mar&#x2013;Apr 2026
                                          </span>
                                        </td>
                                        <td
                                          style={{
                                            verticalAlign: "top",
                                            width: "50%",
                                          }}
                                        >
                                          <span style={detailLabel}>
                                            Construction
                                          </span>
                                          <br />
                                          <span style={detailValue}>
                                            $95K on 1/17/26
                                          </span>
                                        </td>
                                      </tr>
                                    </tbody>
                                  </table>
                                </td>
                              </tr>

                              {/* Contact */}
                              <tr>
                                <td style={cardContact}>
                                  <table cellPadding={0} cellSpacing={0} style={{ width: "100%" }}>
                                    <tbody>
                                      <tr>
                                        <td style={{ verticalAlign: "middle", width: 20 }}>
                                          <div style={avatar}>ZS</div>
                                        </td>
                                        <td style={{ verticalAlign: "middle", paddingLeft: 6, fontSize: 12, color: "#0f172a" }}>
                                          <span style={{ fontWeight: 600 }}>Z. Schultz</span>{" "}
                                          <span style={{ color: "#94a3b8", fontSize: 10 }}>(Owner)</span>
                                        </td>
                                        <td style={{ verticalAlign: "middle", textAlign: "right" as const, fontSize: 12, color: "#64748b" }}>
                                          (323) 661-1955
                                        </td>
                                      </tr>
                                    </tbody>
                                  </table>
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </td>
              </tr>
            </tbody>
          </table>

          {/* Mobile-only: map image + card stacked — hidden on desktop */}
          <table cellPadding={0} cellSpacing={0} width="100%" className="mobile-section" style={{ display: "none" }}>
            <tbody>
              {/* Map as a real image */}
              <tr>
                <td style={{ padding: 0 }}>
                  <img
                    src="https://openingsignal.com/images/restaurant-map-view.png"
                    alt="Restaurant map"
                    style={{ width: "100%", display: "block", height: "auto" }}
                  />
                </td>
              </tr>
              {/* Lead card below map */}
              <tr>
                <td style={{ padding: "12px 16px" }}>
                  <table cellPadding={0} cellSpacing={0} style={{ width: "100%", borderRadius: 10, border: "1px solid #e2e8f0", overflow: "hidden", backgroundColor: "#ffffff", boxShadow: "0 4px 16px rgba(0,0,0,0.1)" }}>
                    <tbody>
                      <tr>
                        <td style={{ padding: "12px 14px 10px" }}>
                          <span style={{ fontSize: 16, fontWeight: 700, color: "#0f172a" }}>Boo&apos;s Silverlake</span>
                          <br />
                          <span style={{ fontSize: 12, color: "#64748b" }}>1411 W Sunset Blvd, Los Angeles, CA 90026</span>
                          <div style={{ marginTop: 6 }}>
                            <span style={badgeAmber}>Early Signal</span>{" "}
                            <span style={badgeBlue}>New</span>{" "}
                            <span style={badgeLicensePending}>
                              <Wine style={{ width: 10, height: 10, display: "inline", verticalAlign: "middle", marginRight: 2 }} />
                              Pending License
                            </span>
                          </div>
                        </td>
                      </tr>
                      {/* Timeline */}
                      <tr>
                        <td style={{ padding: "0 14px 10px" }}>
                          <table cellPadding={0} cellSpacing={0} style={{ width: "100%", borderCollapse: "collapse" as const }}>
                            <tbody>
                              <tr>
                                <td style={trackCellDoneFirst}><div style={dotDone}>&#x2713;</div></td>
                                <td style={trackCellDone}><div style={dotDone}>&#x2713;</div></td>
                                <td style={trackCellEmpty}><div style={dotEmpty} /></td>
                                <td style={trackCellEmptyLast}><div style={dotEmpty} /></td>
                              </tr>
                              <tr>
                                <td style={timelineLabel}>LLC<br />Filed</td>
                                <td style={timelineLabel}>Building<br />Permit</td>
                                <td style={timelineLabel}>Health<br />Inspection</td>
                                <td style={timelineLabel}>Grand<br />Opening</td>
                              </tr>
                            </tbody>
                          </table>
                        </td>
                      </tr>
                      {/* Details */}
                      <tr>
                        <td style={{ padding: "8px 14px", borderTop: "1px solid #f1f5f9" }}>
                          <table cellPadding={0} cellSpacing={0} style={{ width: "100%" }}>
                            <tbody>
                              <tr>
                                <td style={{ verticalAlign: "top", width: "50%" }}>
                                  <span style={detailLabel}>Estimated opening</span><br />
                                  <span style={detailValue}>Mar&#x2013;Apr 2026</span>
                                </td>
                                <td style={{ verticalAlign: "top", width: "50%" }}>
                                  <span style={detailLabel}>Construction</span><br />
                                  <span style={detailValue}>$95K on 1/17/26</span>
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        </td>
                      </tr>
                      {/* Contact */}
                      <tr>
                        <td style={{ padding: "8px 14px", backgroundColor: "#f8fafc", borderTop: "1px solid #f1f5f9" }}>
                          <table cellPadding={0} cellSpacing={0} style={{ width: "100%" }}>
                            <tbody>
                              <tr>
                                <td style={{ verticalAlign: "middle", width: 20 }}>
                                  <div style={avatar}>ZS</div>
                                </td>
                                <td style={{ verticalAlign: "middle", paddingLeft: 6, fontSize: 13, color: "#0f172a" }}>
                                  <span style={{ fontWeight: 600 }}>Z. Schultz</span>{" "}
                                  <span style={{ color: "#94a3b8", fontSize: 11 }}>(Owner)</span>
                                </td>
                                <td style={{ verticalAlign: "middle", textAlign: "right" as const, fontSize: 13, color: "#64748b" }}>
                                  (323) 661-1955
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </td>
              </tr>
            </tbody>
          </table>

          {/* Spacer between map and features */}
          <Section style={{ padding: "16px 0 0" }} />

          {/* What it does */}
          <Section style={featureBox} className="feature-box">
            <Text style={featureTitle}>What you get</Text>

            <table
              cellPadding={0}
              cellSpacing={0}
              style={{ width: "100%", tableLayout: "fixed" as const }}
            >
              <tbody>
                <tr>
                  <td style={bulletCell}>&#x2022;</td>
                  <td style={bulletText}>
                    <strong>Live lead updates</strong> — sourced from permits,
                    inspections, licenses &amp; registrations
                  </td>
                </tr>
                <tr>
                  <td style={bulletCell}>&#x2022;</td>
                  <td style={bulletText}>
                    <strong>Contact info</strong> — owner names, emails &amp;
                    phone numbers
                  </td>
                </tr>
                <tr>
                  <td style={bulletCell}>&#x2022;</td>
                  <td style={bulletText}>
                    <strong>Opening timeline</strong> — every milestone from
                    filing to grand opening
                  </td>
                </tr>
              </tbody>
            </table>
          </Section>

          {/* Stats row */}
          <Section style={statsRow} className="stats-row">
            <table
              cellPadding={0}
              cellSpacing={0}
              style={{ width: "100%", textAlign: "center" as const }}
            >
              <tbody>
                <tr>
                  <td style={statCell}>
                    <span style={statNumber}>6,000+</span>
                    <br />
                    <span style={statLabel}>restaurants found</span>
                  </td>
                  <td style={statCell}>
                    <span style={statNumber}>4x</span>
                    <br />
                    <span style={statLabel}>faster discovery</span>
                  </td>
                  <td style={statCell}>
                    <span style={statNumber}>85%</span>
                    <br />
                    <span style={statLabel}>first contact rate</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </Section>

          {/* CTA */}
          <Section style={ctaSection} className="cta-section">
            <Button href={referralUrl} style={ctaButton}>
              Claim Your 50% Discount
            </Button>
          </Section>

          <Hr style={divider} />

          <Text style={footer}>
            This offer is for new subscribers only. You received this because{" "}
            {referrerEmail} referred you through OpeningSignal.
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

/* ── Styles ─────────────────────────────────── */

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
  maxWidth: 680,
  overflow: "hidden",
};

const wordmarkSection: React.CSSProperties = {
  textAlign: "center" as const,
  padding: "28px 0 0",
};

const wordmarkLink: React.CSSProperties = {
  fontSize: 24,
  fontWeight: 700,
  color: "#0f172a",
  textDecoration: "none",
  letterSpacing: "-0.02em",
};

const headline: React.CSSProperties = {
  fontSize: 22,
  fontWeight: 700,
  color: "#0f172a",
  textAlign: "center" as const,
  padding: "0 24px",
  margin: "16px 0 4px",
};

const paragraph: React.CSSProperties = {
  fontSize: 15,
  lineHeight: "1.6",
  color: "#475569",
  padding: "0 24px",
  margin: "0 0 20px",
  textAlign: "center" as const,
};

/* ── Map background + Card ─────────────────── */

const mapBgCell: React.CSSProperties = {
  backgroundImage: "url(https://openingsignal.com/images/restaurant-map-view.png)",
  backgroundSize: "cover",
  backgroundPosition: "center top",
  backgroundRepeat: "no-repeat",
  padding: 0,
};

const cardCell: React.CSSProperties = {
  width: "38%",
  padding: "16px 12px 16px 0",
  verticalAlign: "top",
};

/* ── Lead Card ─────────────────────────────── */

const card: React.CSSProperties = {
  width: "100%",
  borderRadius: 8,
  border: "1px solid #e2e8f0",
  overflow: "hidden",
  backgroundColor: "#ffffff",
  boxShadow: "0 8px 24px rgba(0,0,0,0.14)",
};

const cardHeader: React.CSSProperties = {
  padding: "10px 12px 8px",
  borderBottom: "1px solid #f1f5f9",
};

const cardName: React.CSSProperties = {
  fontSize: 14,
  fontWeight: 700,
  color: "#0f172a",
};

const cardAddress: React.CSSProperties = {
  fontSize: 11,
  color: "#64748b",
};

const badgeAmber: React.CSSProperties = {
  display: "inline-block",
  fontSize: 9,
  fontWeight: 600,
  color: "#92400e",
  backgroundColor: "#fef3c7",
  padding: "2px 6px",
  borderRadius: 3,
};

const badgeBlue: React.CSSProperties = {
  display: "inline-block",
  fontSize: 9,
  fontWeight: 600,
  color: "#1e40af",
  backgroundColor: "#dbeafe",
  padding: "2px 6px",
  borderRadius: 3,
};

const badgeLicensePending: React.CSSProperties = {
  display: "inline-block",
  fontSize: 9,
  fontWeight: 600,
  color: "#854d0e",
  backgroundColor: "#fef9c3",
  padding: "2px 6px",
  borderRadius: 3,
};

/* ── Timeline (continuous track) ───────────── */

const timelineTable: React.CSSProperties = {
  width: "100%",
  marginTop: 10,
  borderCollapse: "collapse" as const,
};

const trackCellBase: React.CSSProperties = {
  width: "25%",
  height: 16,
  textAlign: "center" as const,
  verticalAlign: "middle",
  padding: 0,
  lineHeight: "0",
};

const trackCellDoneFirst: React.CSSProperties = {
  ...trackCellBase,
  backgroundColor: "#059669",
  borderRadius: "8px 0 0 8px",
};

const trackCellDone: React.CSSProperties = {
  ...trackCellBase,
  backgroundColor: "#059669",
};

const trackCellEmpty: React.CSSProperties = {
  ...trackCellBase,
  backgroundColor: "#e2e8f0",
};

const trackCellEmptyLast: React.CSSProperties = {
  ...trackCellBase,
  backgroundColor: "#e2e8f0",
  borderRadius: "0 8px 8px 0",
};

const dotBase: React.CSSProperties = {
  width: 18,
  height: 18,
  borderRadius: 9,
  display: "inline-block",
  textAlign: "center" as const,
  fontSize: 10,
  fontWeight: 700,
  lineHeight: "14px",
  verticalAlign: "middle",
  border: "2px solid #ffffff",
  boxSizing: "border-box" as const,
};

const dotDone: React.CSSProperties = {
  ...dotBase,
  backgroundColor: "#047857",
  color: "#ffffff",
};

const dotEmpty: React.CSSProperties = {
  ...dotBase,
  backgroundColor: "#cbd5e1",
  color: "#cbd5e1",
};

const timelineLabel: React.CSSProperties = {
  fontSize: 7,
  color: "#64748b",
  textAlign: "center" as const,
  paddingTop: 3,
};

/* ── Card Details ──────────────────────────── */

const cardDetailsCompact: React.CSSProperties = {
  padding: "8px 12px",
  borderBottom: "1px solid #f1f5f9",
};

const detailLabel: React.CSSProperties = {
  fontSize: 9,
  color: "#94a3b8",
  textTransform: "uppercase" as const,
  letterSpacing: "0.02em",
};

const detailValue: React.CSSProperties = {
  fontSize: 12,
  color: "#0f172a",
  fontWeight: 500,
};

/* ── Card Contact ──────────────────────────── */

const cardContact: React.CSSProperties = {
  padding: "8px 12px",
  backgroundColor: "#f8fafc",
};

const avatar: React.CSSProperties = {
  width: 20,
  height: 20,
  borderRadius: 10,
  backgroundColor: "#1e293b",
  color: "#ffffff",
  fontSize: 8,
  fontWeight: 600,
  textAlign: "center" as const,
  lineHeight: "20px",
};

const contactName: React.CSSProperties = {
  fontSize: 11,
  fontWeight: 600,
  color: "#0f172a",
};

const contactRole: React.CSSProperties = {
  fontSize: 10,
  color: "#64748b",
};

/* ── Feature Box ───────────────────────────── */

const featureBox: React.CSSProperties = {
  backgroundColor: "#f8fafc",
  border: "1px solid #e2e8f0",
  borderRadius: 8,
  margin: "0 24px 20px",
  padding: "16px 20px",
  overflow: "hidden",
  boxSizing: "border-box" as const,
};

const featureTitle: React.CSSProperties = {
  fontSize: 14,
  fontWeight: 700,
  color: "#0f172a",
  margin: "0 0 10px",
  textTransform: "uppercase" as const,
  letterSpacing: "0.03em",
};

const bulletCell: React.CSSProperties = {
  color: "#059669",
  fontSize: 18,
  lineHeight: "1.6",
  verticalAlign: "top",
  paddingRight: 8,
  width: 16,
};

const bulletText: React.CSSProperties = {
  fontSize: 14,
  lineHeight: "1.6",
  color: "#334155",
  paddingBottom: 6,
  wordBreak: "break-word" as const,
};

/* ── Stats ─────────────────────────────────── */

const statsRow: React.CSSProperties = {
  padding: "0 24px 20px",
};

const statCell: React.CSSProperties = {
  padding: "0 8px",
};

const statNumber: React.CSSProperties = {
  fontSize: 20,
  fontWeight: 700,
  color: "#059669",
};

const statLabel: React.CSSProperties = {
  fontSize: 12,
  color: "#64748b",
};

/* ── CTA & Footer ──────────────────────────── */

const ctaSection: React.CSSProperties = {
  textAlign: "center" as const,
  padding: "0 24px 28px",
};

const ctaButton: React.CSSProperties = {
  backgroundColor: "#059669",
  borderRadius: 8,
  color: "#ffffff",
  display: "inline-block",
  fontSize: 15,
  fontWeight: 600,
  padding: "14px 32px",
  textDecoration: "none",
};

const divider: React.CSSProperties = {
  borderColor: "#e2e8f0",
  margin: "0 24px",
};

const footer: React.CSSProperties = {
  fontSize: 12,
  color: "#94a3b8",
  textAlign: "center" as const,
  padding: "16px 24px 24px",
  lineHeight: "1.5",
};

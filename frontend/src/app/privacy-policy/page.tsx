import type { Metadata } from "next";
import { LegalEmail, LegalLink, LegalPage, LegalSection } from "@/components/content/LegalPage";
import { createPageMetadata } from "@/lib/site-metadata";

export const metadata: Metadata = createPageMetadata({
  title: "Privacy Policy | OpeningSignal",
  description: "What OpeningSignal collects, what our leads include, who we share it with, and how to be removed.",
  path: "/privacy-policy",
  openGraphTitle: "OpeningSignal Privacy Policy",
});

export default function PrivacyPolicyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      summary="This policy explains how OpeningSignal, Inc. (“we”) handles information about our customers and the people who appear in our leads."
      updated="December 22, 2026"
    >
      <LegalSection title="If you use OpeningSignal">
        <p>We collect:</p>
        <ul>
          <li><strong>Account:</strong> name, email, company, job title, what you sell and your territory</li>
          <li><strong>Payment:</strong> plan, billing address and payment status (Stripe handles your card number)</li>
          <li><strong>Activity:</strong> pages and leads viewed, searches, saved leads and exports</li>
          <li><strong>Device:</strong> IP address, browser, and the site or ad that referred you</li>
          <li><strong>Messages:</strong> emails, demo requests and forms</li>
          <li><strong>CRM:</strong> the records needed to match and send leads, if you connect one</li>
        </ul>
        <p>
          We use this to run, secure and improve the service, support you and measure our marketing.{" "}
          <strong>We do not sell our customers’ account information.</strong>
        </p>
        <p>
          If you sign in with Google, we receive your name, email and photo, and we follow the{" "}
          <LegalLink href="https://developers.google.com/terms/api-services-user-data-policy">
            Google API Services User Data Policy
          </LegalLink>
          , including its Limited Use requirements. If someone invites or refers you, we receive your email from them.
        </p>
      </LegalSection>

      <LegalSection title="If you appear in a lead" id="leads">
        <p>
          Our leads cover businesses that are preparing to open. They can include the name, role, phone, email, address
          and public social profile of the people who run them, including personal details an owner uses for the
          business. We gather these from government records, news, websites, job posts, public social posts and data
          companies.
        </p>
        <p>
          <strong>We sell access to leads, including this personal information,</strong> to customers who may export
          them or send them to a CRM.
        </p>
      </LegalSection>

      <LegalSection title="How to be removed" id="remove-me">
        <p>
          Please email <LegalEmail subject="Remove my information" /> with the business name and the phone or email you
          would like removed. It is free, and you do not need an account. We will remove your contact details and stop
          selling them, though we cannot change government records or recall copies customers have already exported.
        </p>
      </LegalSection>

      <LegalSection title="Who we share information with">
        <ul>
          <li><strong>Hosting and storage:</strong> Supabase, Vercel, Cloudflare</li>
          <li><strong>Payments:</strong> Stripe</li>
          <li><strong>Sign-in and analytics:</strong> Google, Mixpanel, Vercel</li>
          <li><strong>Error reports:</strong> Sentry, which records some visits with text and images hidden</li>
          <li><strong>Email and customer records:</strong> Resend, HubSpot</li>
          <li><strong>Maps:</strong> Mapbox</li>
          <li><strong>Contact lookups:</strong> SearchBug and similar companies</li>
          <li><strong>Lead research and summaries:</strong> AI providers</li>
        </ul>
        <p>
          We may also share information with your team’s admin, with tools you connect, with a new owner if our company
          is sold or merged, and when needed to comply with the law, prevent fraud or protect our rights and the safety
          of others.
        </p>
      </LegalSection>

      <LegalSection title="Cookies">
        <p>
          We use cookies and similar storage to keep you signed in, remember your settings and measure our site and ads.
          You can block them in your browser, though sign-in may not work. We do not currently respond to Do Not Track or
          Global Privacy Control signals.
        </p>
      </LegalSection>

      <LegalSection title="Your choices">
        <p>
          You can ask us for a copy of your information, or ask us to correct it, delete it, stop selling it or stop
          sending you marketing email. Please email <LegalEmail subject="Privacy request" />, and we will reply within 45
          days. We may need to confirm your identity, and you may have someone else make the request for you.
        </p>
        <p>
          We will not treat you differently for asking. If we cannot fulfill a request, we will explain why, and you may
          ask us to reconsider or contact your state’s attorney general.
        </p>
      </LegalSection>

      <LegalSection title="Storage and security">
        <p>
          We keep account information while your account is open and lead information while it is useful, unless you ask
          us to delete it. We may keep what we need for tax, billing, legal or security reasons. We take reasonable steps
          to protect information, although no online service is completely secure.
        </p>
        <p>OpeningSignal is for people 18 and older, and we do not knowingly collect information from children.</p>
      </LegalSection>

      <LegalSection title="Changes and questions">
        <p>
          We will update the date above when this policy changes, and email customers or post a notice if the change is
          important. For questions, email <LegalEmail />.
        </p>
      </LegalSection>
    </LegalPage>
  );
}

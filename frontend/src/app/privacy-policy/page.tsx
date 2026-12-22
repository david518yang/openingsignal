import type { Metadata } from "next";
import { LegalEmail, LegalLink, LegalPage, LegalSection } from "@/components/content/LegalPage";
import { createPageMetadata } from "@/lib/site-metadata";

export const metadata: Metadata = createPageMetadata({
  title: "Privacy Policy | OpeningSignal",
  description:
    "How OpeningSignal collects, uses and shares personal information, what our leads include, and how to ask us to remove yours.",
  path: "/privacy-policy",
  openGraphTitle: "OpeningSignal Privacy Policy",
});

export default function PrivacyPolicyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      summary="Your privacy matters to us. This policy explains what we collect from our customers, what we include in the leads we sell, and how you can ask us to correct or remove your information."
      updated="December 22, 2026"
    >
      <LegalSection title="Who this policy covers">
        <p>
          OpeningSignal, Inc. (“we” or “us”) runs openingsignal.com, which helps sales teams find businesses that are
          about to open. This policy covers both the people who use our website and service, and the business owners and
          operators who may appear in our leads.
        </p>
      </LegalSection>

      <LegalSection title="If you use OpeningSignal">
        <p>When you visit our site or use our service, we collect:</p>
        <ul>
          <li>
            <strong>Account details,</strong> such as your name, email, company, job title, what you sell and your sales
            territory
          </li>
          <li>
            <strong>Payment details,</strong> such as your plan, billing address and payment status, while Stripe
            handles your card so that we never store the full number
          </li>
          <li>
            <strong>Activity,</strong> such as the pages and leads you view, your searches, and the leads you save or
            export
          </li>
          <li>
            <strong>Device details,</strong> such as your IP address, your browser, and the site or ad that brought you
            to us
          </li>
          <li><strong>Messages,</strong> such as emails, demo requests and forms you send us</li>
          <li><strong>CRM records,</strong> if you connect a CRM, so that we can match and send leads for you</li>
        </ul>
        <p>
          We use this information to run your account, provide support, fix problems, keep the service secure, improve
          our product and understand how well our marketing works.{" "}
          <strong>We do not sell our customers’ account information.</strong>
        </p>
        <p>
          If you choose to sign in with Google, we receive your name, email and profile photo, and we handle information
          from Google in line with the{" "}
          <LegalLink href="https://developers.google.com/terms/api-services-user-data-policy">
            Google API Services User Data Policy
          </LegalLink>
          , including its Limited Use requirements. If a colleague invites or refers you, we receive your email address
          from them.
        </p>
      </LegalSection>

      <LegalSection title="If you appear in one of our leads" id="leads">
        <p>
          Our leads describe businesses that are preparing to open, and they can include the name, role, phone number,
          email, business address and public social profile of the people who run them. Some owners use a personal phone
          number, email or home address for their business, so a lead may include those details as well.
        </p>
        <p>
          We gather this information from government records, news, websites, job posts, public social media posts and
          companies that supply contact data. <strong>We sell access to leads, including this personal information,</strong>{" "}
          to customers who may view them, export them or send them to their CRM.
        </p>
      </LegalSection>

      <LegalSection title="Asking us to remove you" id="remove-me">
        <p>
          If you would prefer not to appear in our leads, please email{" "}
          <LegalEmail subject="Remove my information" /> with the name of the business and the phone number or email you
          would like removed. There is no charge, and you do not need an account.
        </p>
        <p>
          We will remove your contact details from our leads and stop selling them. Please understand that we are not
          able to change the original government record or recall copies that customers have already exported.
        </p>
      </LegalSection>

      <LegalSection title="Who we share information with">
        <p>We rely on a small number of trusted companies to help us run OpeningSignal:</p>
        <ul>
          <li><strong>Hosting and storage:</strong> Supabase, Vercel and Cloudflare</li>
          <li><strong>Payments:</strong> Stripe</li>
          <li><strong>Sign-in:</strong> Google</li>
          <li><strong>Understanding how the site is used:</strong> Google, Mixpanel and Vercel</li>
          <li>
            <strong>Finding and fixing errors:</strong> Sentry, which records some visits with text and images hidden
          </li>
          <li><strong>Email and customer records:</strong> Resend and HubSpot</li>
          <li><strong>Maps:</strong> Mapbox</li>
          <li><strong>Finding business contacts:</strong> SearchBug and similar companies</li>
          <li><strong>Reading records and preparing lead summaries:</strong> AI providers</li>
        </ul>
        <p>
          We may also share information with your team’s admin if you are on a team plan, with tools you choose to
          connect, and with a new owner if our company is ever sold or merged. In some cases we may need to share
          information to comply with the law, to prevent fraud or abuse, or to protect our rights and the safety of
          others.
        </p>
      </LegalSection>

      <LegalSection title="Cookies">
        <p>
          We use cookies and similar browser storage to keep you signed in, remember your settings, and learn which
          pages and ads are useful. You are welcome to block or delete cookies in your browser, although you may not be
          able to sign in without them. Our site does not currently respond to browser privacy signals such as Do Not
          Track or Global Privacy Control.
        </p>
      </LegalSection>

      <LegalSection title="How long we keep information">
        <p>
          We keep your account information for as long as your account is open. If you ask us to delete it, we will do
          so, apart from anything we need to keep for tax, billing, legal or security reasons. We keep lead information
          for as long as it is useful to our customers, or until we act on a request to remove it.
        </p>
      </LegalSection>

      <LegalSection title="Your choices">
        <p>Wherever you live in the United States, you are welcome to ask us to:</p>
        <ul>
          <li>Share a copy of the information we have about you</li>
          <li>Correct or delete it</li>
          <li>Stop selling it</li>
          <li>Stop sending you marketing emails</li>
        </ul>
        <p>
          To make a request, please email <LegalEmail subject="Privacy request" /> and we will reply within 45 days. We
          may ask for a few details to confirm your identity, and you may also authorize someone else to make the
          request for you. We will never treat you differently for making one.
        </p>
        <p>
          If we are unable to fulfill your request, we will explain why, and you are welcome to reply and ask us to
          reconsider. You may also contact your state’s attorney general.
        </p>
      </LegalSection>

      <LegalSection title="Security and children’s privacy">
        <p>
          We take reasonable steps to protect the information we hold, although no online service can promise complete
          security. OpeningSignal is intended for people who are 18 or older, and we do not knowingly collect
          information from children.
        </p>
      </LegalSection>

      <LegalSection title="Changes and questions">
        <p>
          We may update this policy from time to time, and the date at the top will always show the latest version. If a
          change is important, we will also email our customers or post a notice on our site. If you have any questions,
          we are happy to help at <LegalEmail />.
        </p>
      </LegalSection>
    </LegalPage>
  );
}

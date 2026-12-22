import type { Metadata } from "next";
import { LegalEmail, LegalLink, LegalPage, LegalSection } from "@/components/content/LegalPage";
import { createPageMetadata } from "@/lib/site-metadata";

export const metadata: Metadata = createPageMetadata({
  title: "Privacy Policy | OpeningSignal",
  description: "What OpeningSignal collects, what we sell in leads, who we share it with, and how to be removed.",
  path: "/privacy-policy",
  openGraphTitle: "OpeningSignal Privacy Policy",
});

export default function PrivacyPolicyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      summary="We collect what we need to run your account. We also sell leads about new businesses, and a lead can include the owner’s contact details. If you are in a lead, you can ask us to remove you."
      updated="December 22, 2026"
    >
      <LegalSection title="If you use OpeningSignal">
        <p>OpeningSignal, Inc. (“we”) runs openingsignal.com. We collect:</p>
        <ul>
          <li><strong>Your account:</strong> name, email, company, job, what you sell and your sales territory</li>
          <li>
            <strong>Payments:</strong> your plan, billing address and payment status. Stripe handles your card. We
            never store the full number.
          </li>
          <li><strong>What you do here:</strong> pages and leads you view, searches, saved leads and exports</li>
          <li><strong>Your device:</strong> IP address, browser, and the site or ad that sent you</li>
          <li><strong>Messages:</strong> emails, demo requests and forms you send us</li>
          <li><strong>Your CRM, if you connect it:</strong> the records we need to match and send leads</li>
        </ul>
        <p>
          We use this to run your account, give support, fix problems, improve the product and measure our marketing.
        </p>
        <p>
          If you sign in with Google, we get your name, email and photo. We follow the{" "}
          <LegalLink href="https://developers.google.com/terms/api-services-user-data-policy">
            Google API Services User Data Policy
          </LegalLink>
          , including its Limited Use rules. If someone invites you, they give us your email.
        </p>
        <p><strong>We do not sell our customers’ account information.</strong></p>
      </LegalSection>

      <LegalSection title="If you are in a lead" id="leads">
        <p>
          A lead is about a business that is opening. It can include the name, role, phone, email, business address
          and public social profile of the people who run it. If an owner uses a personal phone or home address for
          the business, the lead can include that too.
        </p>
        <p>
          We get this from government records, news, websites, job posts, public social posts and companies that
          supply contact data.
        </p>
        <p>
          <strong>We sell access to leads, including this personal information.</strong> Customers can view leads,
          export them and send them to their CRM.
        </p>
      </LegalSection>

      <LegalSection title="Remove me from your leads" id="remove-me">
        <p>
          Email <LegalEmail subject="Remove my information" />. Tell us the business name and the phone or email to
          remove. It is free, and you do not need an account.
        </p>
        <p>
          We will remove your contact details and stop selling them. We cannot change government records or take back
          copies that customers already exported.
        </p>
      </LegalSection>

      <LegalSection title="Who we share information with">
        <p>These companies help us run OpeningSignal:</p>
        <ul>
          <li><strong>Website and storage:</strong> Supabase, Vercel, Cloudflare</li>
          <li><strong>Payments:</strong> Stripe</li>
          <li><strong>Sign-in:</strong> Google</li>
          <li><strong>How people use the site:</strong> Google, Mixpanel, Vercel</li>
          <li><strong>Error reports:</strong> Sentry. It records some visits, with text and images hidden.</li>
          <li><strong>Email and customer records:</strong> Resend, HubSpot</li>
          <li><strong>Maps:</strong> Mapbox</li>
          <li><strong>Finding business contacts:</strong> SearchBug and similar companies</li>
          <li><strong>Reading records and writing lead summaries:</strong> AI companies</li>
        </ul>
        <p>We also share information:</p>
        <ul>
          <li>With your team’s admin, if you are on a team plan</li>
          <li>With tools you connect, such as a CRM</li>
          <li>When the law requires it, or to stop fraud or abuse</li>
          <li>With a buyer, if we sell or merge the company</li>
        </ul>
      </LegalSection>

      <LegalSection title="Cookies">
        <p>
          We use cookies and similar browser storage to keep you signed in, remember your settings, and learn which
          pages and ads work. You can block cookies in your browser, but sign-in may stop working.
        </p>
        <p>Our site does not respond to browser privacy signals, such as Do Not Track or Global Privacy Control.</p>
      </LegalSection>

      <LegalSection title="How long we keep it">
        <p>
          We keep account information while your account is open. If you ask us to delete it, we will, except for what
          we must keep for tax, billing, legal or security reasons. We keep leads while they are useful, or until you
          ask us to remove you.
        </p>
      </LegalSection>

      <LegalSection title="Your choices">
        <p>You can ask us to:</p>
        <ul>
          <li>Show you what we have about you</li>
          <li>Correct it or delete it</li>
          <li>Stop selling it</li>
          <li>Stop sending you marketing email</li>
        </ul>
        <p>
          Email <LegalEmail subject="Privacy request" />. We will reply within 45 days. We may ask you to confirm who
          you are. Someone else can ask for you if you allow it. We will not treat you differently for asking.
        </p>
        <p>
          If we say no, we will tell you why. You can reply and ask us to look again, or complain to your state’s
          attorney general.
        </p>
      </LegalSection>

      <LegalSection title="Safety, changes and questions">
        <p>
          We take reasonable steps to protect information, but no website is completely secure. OpeningSignal is for
          people 18 and older, and we do not knowingly collect information from children.
        </p>
        <p>
          If we change this policy, we will update the date at the top. If the change is important, we will also email
          customers or post a notice on the site.
        </p>
        <p>Questions? Email <LegalEmail />.</p>
      </LegalSection>
    </LegalPage>
  );
}

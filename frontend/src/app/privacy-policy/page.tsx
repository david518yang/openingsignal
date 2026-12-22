import type { Metadata } from "next";
import { SimpleTable } from "@/components/content/ContentPage";
import { LegalAddress, LegalEmail, LegalLink, LegalPage, LegalSection } from "@/components/content/LegalPage";
import { createPageMetadata } from "@/lib/site-metadata";

export const metadata: Metadata = createPageMetadata({
  title: "Privacy Policy | OpeningSignal",
  description:
    "What OpeningSignal collects from customers, what business contact data we sell in leads, who we share it with, and how to have it removed.",
  path: "/privacy-policy",
  openGraphTitle: "OpeningSignal Privacy Policy",
});

const CUSTOMER_DATA = [
  ["What", "Examples", "Why we use it"],
  ["Account", "Name, email, company, job title, what you sell, your territory", "Run your account and show the right leads"],
  ["Payment", "Plan, billing address, payment status. Stripe handles your card; we never store the full number.", "Charge you and keep tax records"],
  ["Activity", "Pages and leads you view, searches, filters, saved leads, exports, contact lookups", "Run the product, apply plan limits, improve the service"],
  ["Device", "IP address, browser, cookies, the site or ad that sent you", "Security, fixing errors, measuring our marketing"],
  ["Messages", "Emails, demo requests and forms you send us", "Reply and give support"],
  ["Connected CRM", "The access you grant, and the records needed to match and send leads", "Send leads to your CRM when you ask"],
];

const VENDORS = [
  ["Who", "What they do for us"],
  ["Supabase, Vercel, Cloudflare", "Host the site, the database and files"],
  ["Stripe", "Payments"],
  ["Google", "Sign-in and site analytics"],
  ["Mixpanel, Vercel Analytics", "Product analytics"],
  ["Sentry", "Error reports, and recordings of some sessions with text and media hidden"],
  ["Resend, HubSpot", "Email and customer records"],
  ["Mapbox", "Maps"],
  ["SearchBug and similar data companies", "Look up business contacts for a lead"],
  ["AI providers", "Read public records and write lead briefs"],
];

export default function PrivacyPolicyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      summary="We collect what we need to run your account. We also collect and sell information about new businesses, including contact details for the people who run them. If you are in a lead, you can ask us to remove you."
      updated="December 21, 2026"
    >
      <LegalSection title="Who this covers">
        <p>OpeningSignal, Inc. (“we”) runs openingsignal.com. This policy covers two groups:</p>
        <ul>
          <li><strong>Customers and visitors:</strong> people who use our site or product.</li>
          <li><strong>People in our leads:</strong> owners, operators and others named in records about a new business.</li>
        </ul>
      </LegalSection>

      <LegalSection title="If you use OpeningSignal">
        <p>This is what we collect and why.</p>
        <SimpleTable rows={CUSTOMER_DATA} caption="Customer information we collect and why" />
        <p>
          Most of it comes from you or your device. If you sign in with Google, we get your name, email and
          profile photo. If someone refers or invites you, they give us your email.
        </p>
        <p><strong>We do not sell our customers’ account information.</strong></p>
        <p>
          Our use of information from Google APIs follows the{" "}
          <LegalLink href="https://developers.google.com/terms/api-services-user-data-policy">
            Google API Services User Data Policy
          </LegalLink>
          , including its Limited Use rules.
        </p>
      </LegalSection>

      <LegalSection title="If you are in a lead" id="leads">
        <p>
          We help sales teams find businesses that are about to open. A lead can include a person’s name, role,
          business address, phone, email and public social profile. Some small business owners use a personal
          phone, email or home address for their business, so a lead can include those too.
        </p>
        <p>We get this information from:</p>
        <ul>
          <li>Government records, such as permits, licenses and business registrations</li>
          <li>News, business websites, job posts and public social posts</li>
          <li>Companies that supply contact data</li>
        </ul>
        <p>
          <strong>We sell access to leads.</strong> Paying customers can view them, export them and send them to
          their CRM. Some state laws call this a sale of personal information.
        </p>
      </LegalSection>

      <LegalSection title="Remove me from your leads" id="remove-me">
        <p>
          Email <LegalEmail subject="Remove my information" /> with the subject “Remove my information”. Include
          the business name and the phone or email you want removed. You do not need an account, and it is free.
        </p>
        <p>
          We will remove your contact details from our leads and stop selling them. We cannot remove the original
          government record, or copies a customer already exported.
        </p>
      </LegalSection>

      <LegalSection title="Who we share information with">
        <p>These companies process information for us:</p>
        <SimpleTable rows={VENDORS} caption="Companies that process information for us" />
        <p>We also share information:</p>
        <ul>
          <li>With your team’s admin, if you use a team plan</li>
          <li>With a CRM or other tool, when you connect it</li>
          <li>When the law requires it, or to stop fraud or abuse</li>
          <li>With a buyer, if we sell or merge the company</li>
        </ul>
      </LegalSection>

      <LegalSection title="Cookies and tracking">
        <p>
          We use cookies and browser storage to keep you signed in, remember your settings, see how people use the
          site, and learn which ads and links work. You can block or delete cookies in your browser, but sign-in
          may stop working.
        </p>
        <p>Our site does not currently respond to Do Not Track or Global Privacy Control browser signals.</p>
      </LegalSection>

      <LegalSection title="How long we keep it">
        <p>
          We keep account information while your account is open. When you ask us to delete your account, we delete
          the information, except what we must keep for tax, legal, security or billing reasons.
        </p>
        <p>We keep lead information while it is useful to the product, or until we act on a removal request.</p>
      </LegalSection>

      <LegalSection title="Your choices and rights">
        <p>Wherever you live in the United States, you can ask us to:</p>
        <ul>
          <li>Tell you what we have about you and give you a copy</li>
          <li>Correct it or delete it</li>
          <li>Stop selling it</li>
          <li>Stop sending you marketing email</li>
        </ul>
        <p>
          Email <LegalEmail subject="Privacy request" /> or write to the address below. We will reply within 45
          days. We may ask for details to confirm who you are, and someone you authorize can ask for you. We will
          not treat you differently for asking.
        </p>
        <p>
          If we say no, we will tell you why. You can reply to appeal, and you can complain to your state’s
          attorney general.
        </p>
      </LegalSection>

      <LegalSection title="Security and children">
        <p>We take reasonable steps to protect information, but no online service is completely secure.</p>
        <p>OpeningSignal is for people 18 and older. We do not knowingly collect information from children.</p>
      </LegalSection>

      <LegalSection title="Changes and contact">
        <p>
          If we change this policy, we will update the date at the top. If the change is important, we will also
          email customers or post a notice on the site.
        </p>
        <p>Questions? Email <LegalEmail /> or write to:</p>
        <LegalAddress />
      </LegalSection>
    </LegalPage>
  );
}

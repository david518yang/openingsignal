import type { Metadata } from "next";
import { LegalAddress, LegalEmail, LegalLink, LegalPage, LegalSection } from "@/components/content/LegalPage";
import { createPageMetadata } from "@/lib/site-metadata";

export const metadata: Metadata = createPageMetadata({
  title: "Terms of Service | OpeningSignal",
  description:
    "The rules for using OpeningSignal: plans, renewal and cancellation, how you may use leads, and what we do and do not promise.",
  path: "/terms",
  openGraphTitle: "OpeningSignal Terms of Service",
});

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      summary="Use leads for your own sales work, follow the law when you contact people, and do not resell the data. Plans renew until you cancel."
      updated="December 21, 2026"
    >
      <LegalSection title="The agreement">
        <p>
          These terms are a contract between you and OpeningSignal, Inc. (“we”). By creating an account or using
          the service, you agree to them. If you use OpeningSignal for a company, you confirm that you can agree
          for that company. If we have a signed contract with you, that contract wins where the two differ.
        </p>
      </LegalSection>

      <LegalSection title="Your account">
        <ul>
          <li>You must be at least 18 and give us correct information.</li>
          <li>Keep your password and API keys private. You are responsible for what happens under your account.</li>
          <li>Each login is for one person. Team plans need a seat for each person.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Plans, renewal and cancellation" id="billing">
        <ul>
          <li>
            <strong>Price:</strong> the price and limits of your plan are shown when you subscribe. Tax may be
            added.
          </li>
          <li>
            <strong>Free trial:</strong> if your plan has one, we charge your card when the trial ends unless you
            cancel first.
          </li>
          <li>
            <strong>Renewal:</strong> your plan renews every month or every year, and we charge your card each
            time, until you cancel.
          </li>
          <li>
            <strong>Cancel:</strong> open Settings, then “Manage subscription”, or email <LegalEmail subject="Cancel my plan" />.
            You keep access until the end of the period you paid for.
          </li>
          <li>
            <strong>Refunds:</strong> we do not refund part of a month or year, unless the law requires it. If we
            charged you by mistake, tell us and we will fix it.
          </li>
          <li>
            <strong>Price changes:</strong> we will email you at least 30 days before a new price applies to you.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="How you may use leads" id="leads">
        <p>
          While you subscribe, you and your team may use leads for your own sales and marketing. You may keep the
          leads you exported and use them the same way after you cancel.
        </p>
        <p>You may not:</p>
        <ul>
          <li>Resell, publish or share leads outside your company</li>
          <li>Use our data to build a competing product or database</li>
          <li>Scrape the site, share logins, or get around plan limits</li>
          <li>Use leads to harass, deceive or discriminate against anyone</li>
          <li>Break the security of the service or slow it down for others</li>
        </ul>
        <p>
          <strong>No background checks.</strong> We are not a consumer reporting agency. You may not use our data
          to decide on a person’s credit, insurance, job, housing or anything else covered by the Fair Credit
          Reporting Act.
        </p>
      </LegalSection>

      <LegalSection title="Contacting people">
        <p>
          You are responsible for your own calls, texts and emails. Follow the laws that apply, including Do Not
          Call, telemarketing, text message and email rules. A phone number or email in a lead does not mean the
          person agreed to hear from you. If someone asks you to stop, stop.
        </p>
      </LegalSection>

      <LegalSection title="What the data is">
        <p>
          Leads come from public records, public web pages and data companies. We use software and AI to combine
          them and to write briefs. Some details will be wrong, late or missing. Opening dates are estimates.
          Check the facts that matter before you rely on them.
        </p>
      </LegalSection>

      <LegalSection title="Other tools you connect">
        <p>
          If you connect a CRM or an AI agent, you let us exchange data with it as you direct. Its own terms apply,
          and we are not responsible for how it works.
        </p>
      </LegalSection>

      <LegalSection title="Who owns what">
        <p>
          We own the service and our lead database. You own the information you add, such as notes and CRM records,
          and you let us use it to run the service for you. If you send us ideas, we may use them without paying
          you.
        </p>
      </LegalSection>

      <LegalSection title="Ending your account">
        <p>
          You can stop using OpeningSignal at any time. We may suspend or close an account that breaks these terms,
          does not pay, or puts others at risk. If we close your account for another reason, we will refund the
          unused part of what you paid.
        </p>
      </LegalSection>

      <LegalSection title="Our promises and limits">
        <p>
          We work to keep the service accurate and online, but we provide it “as is”. To the extent the law allows,
          we make no warranties, including implied warranties of merchantability, fitness for a particular purpose
          and non-infringement. We do not promise that you will win any sale.
        </p>
        <p>
          To the extent the law allows, neither of us owes the other for lost profits or for indirect or
          consequential damages. Our total liability is limited to what you paid us in the 12 months before the
          claim.
        </p>
        <p>
          If someone brings a claim against us because you misused leads or broke the law, you will cover our
          reasonable costs from that claim.
        </p>
        <p>These limits do not apply where the law does not allow them.</p>
      </LegalSection>

      <LegalSection title="Disputes">
        <p>
          Email us first, and we will try to fix the problem. California law applies to these terms. Any lawsuit
          must be filed in the state or federal courts in Los Angeles County, California.
        </p>
      </LegalSection>

      <LegalSection title="Changes and contact">
        <p>
          We may update these terms. If a change is important, we will email you at least 30 days before it applies.
          If you keep using the service after that, you accept the new terms. If a court strikes out one part, the
          rest still applies.
        </p>
        <p>
          Our <LegalLink href="/privacy-policy">Privacy Policy</LegalLink> explains how we handle personal
          information.
        </p>
        <p>Questions? Email <LegalEmail /> or write to:</p>
        <LegalAddress />
      </LegalSection>
    </LegalPage>
  );
}

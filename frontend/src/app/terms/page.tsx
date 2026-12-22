import type { Metadata } from "next";
import { LegalEmail, LegalLink, LegalPage, LegalSection } from "@/components/content/LegalPage";
import { createPageMetadata } from "@/lib/site-metadata";

export const metadata: Metadata = createPageMetadata({
  title: "Terms of Service | OpeningSignal",
  description:
    "The terms for using OpeningSignal, including billing and cancellation, how you may use leads, and what you can expect from us.",
  path: "/terms",
  openGraphTitle: "OpeningSignal Terms of Service",
});

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      summary="Thank you for using OpeningSignal. These terms explain how the service works, what you can expect from us, and what we ask of you in return."
      updated="December 22, 2026"
    >
      <LegalSection title="Our agreement with you">
        <p>
          These terms are an agreement between you and OpeningSignal, Inc. (“we” or “us”), and they apply whenever you
          create an account or use the service. If you are signing up on behalf of a company, you confirm that you are
          able to accept these terms for that company. If you have a separate signed contract with us, that contract
          will take priority wherever the two differ.
        </p>
      </LegalSection>

      <LegalSection title="Your account">
        <p>
          You must be at least 18 years old to use OpeningSignal, and we ask that the information you give us is
          accurate. Each login is meant for one person, so please add a seat for each teammate who needs access.
        </p>
        <p>
          Please keep your password and any API keys private, since you are responsible for activity that takes place
          under your account. If you think someone else has gained access, let us know right away and we will help you
          secure it.
        </p>
      </LegalSection>

      <LegalSection title="Billing, renewal and cancellation" id="billing">
        <p>
          We show you the price of your plan before you subscribe, and tax may be added where it applies. If your plan
          includes a free trial, we will charge your card when the trial ends unless you cancel before then. To keep
          your access uninterrupted, plans renew automatically each month or year, and we charge your card at each
          renewal until you cancel.
        </p>
        <p>
          You can cancel at any time by opening Settings and choosing “Manage subscription”, or by emailing{" "}
          <LegalEmail subject="Cancel my plan" />. You will continue to have access through the end of the period you
          have already paid for.
        </p>
        <p>
          <strong>We do not offer refunds,</strong> so all payments are final unless the law requires otherwise. If you
          believe we have charged you by mistake, please contact us and we will be glad to look into it and correct any
          error.
        </p>
        <p>
          Our prices may change from time to time. If a change affects your plan, we will email you at least 30 days
          before it takes effect so that you have time to decide whether to continue.
        </p>
      </LegalSection>

      <LegalSection title="How you may use leads" id="leads">
        <p>
          You and your team are welcome to use our leads for your own company’s sales and marketing. If you cancel, you
          may keep the leads you have already exported and continue to use them in the same way.
        </p>
        <p>To protect our work and the people who appear in our leads, we ask that you do not:</p>
        <ul>
          <li>Resell, publish or share leads outside your company</li>
          <li>Use our data to build a competing product or database</li>
          <li>Copy our data with bots or other automated tools, except through the features we provide for this</li>
          <li>Share logins or work around the limits of your plan</li>
          <li>Use leads to harass, mislead or discriminate against anyone</li>
          <li>Interfere with the security or performance of the service</li>
        </ul>
        <p>
          Our leads are intended for business outreach only. They may not be used to decide whether someone qualifies
          for credit, insurance, employment, housing or any other purpose covered by the Fair Credit Reporting Act.
        </p>
      </LegalSection>

      <LegalSection title="Contacting people in our leads">
        <p>
          You are responsible for the calls, texts and emails you send, and for following the laws that apply to them,
          including Do Not Call, text message and email marketing rules. Please keep in mind that a phone number or
          email address in a lead does not mean the person has agreed to be contacted, and we ask that you honor any
          request to stop.
        </p>
      </LegalSection>

      <LegalSection title="Accuracy of our leads">
        <p>
          We put a great deal of care into our leads, which are drawn from public records, websites and data companies
          and prepared with the help of AI. Even so, new businesses change their plans often, and some details may be
          incomplete, out of date or incorrect. Opening dates are estimates, so we recommend confirming any detail that
          is important to your decision.
        </p>
      </LegalSection>

      <LegalSection title="Your information and ours">
        <p>
          The notes, records and other information you add remain yours, and you give us permission to use them to
          provide the service to you. OpeningSignal, including our software and lead database, remains our property. We
          always welcome suggestions, and if you share one with us, you agree that we may use it without payment or
          other obligation.
        </p>
        <p>
          If you connect another tool, such as a CRM or an AI agent, we will exchange information with it as you direct.
          Those tools are run by other companies under their own terms, so we cannot take responsibility for how they
          work.
        </p>
      </LegalSection>

      <LegalSection title="Closing or suspending an account">
        <p>
          You are free to stop using OpeningSignal at any time. We may need to suspend or close an account if these
          terms are not followed, if payment is not made, or if the account puts other people or the service at risk.
          When we reasonably can, we will contact you first so that there is a chance to resolve the issue.
        </p>
      </LegalSection>

      <LegalSection title="Our responsibility to you">
        <p>
          We work hard to keep OpeningSignal accurate and available, but we cannot guarantee that it will always be free
          of errors or interruptions, or that it will lead to a particular sale. For that reason, the service is
          provided “as is”, without warranties of any kind, whether express or implied, including any warranty of
          merchantability, fitness for a particular purpose or non-infringement.
        </p>
        <p>
          If something does go wrong, our total responsibility to you is limited to the amount you paid us in the 12
          months before the issue arose. Neither of us will be responsible to the other for lost profits or for other
          indirect losses.
        </p>
        <p>
          If another person or company brings a claim against us because of how you used our leads, or because you did
          not follow these terms or the law, you agree to cover the reasonable costs that result from that claim.
        </p>
        <p>
          Some places do not allow certain limits like these, so they apply to you only as far as the law permits.
        </p>
      </LegalSection>

      <LegalSection title="Resolving a disagreement">
        <p>
          If you have a concern, please email us first, as we would like the opportunity to make it right. If we are
          unable to resolve it together, these terms are governed by California law, and any lawsuit must be brought in
          the state or federal courts located in Los Angeles County, California.
        </p>
      </LegalSection>

      <LegalSection title="Changes to these terms">
        <p>
          We may update these terms as our service grows. If we make an important change, we will email you at least 30
          days before it takes effect, and continuing to use OpeningSignal after that date means you accept the updated
          terms. If a court finds that any part of these terms cannot be enforced, the rest will remain in effect.
        </p>
      </LegalSection>

      <LegalSection title="Contact us">
        <p>
          Our <LegalLink href="/privacy-policy">Privacy Policy</LegalLink> explains how we handle personal information.
          If you have any questions about these terms, we are happy to help at <LegalEmail />.
        </p>
      </LegalSection>
    </LegalPage>
  );
}

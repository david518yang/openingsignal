import type { Metadata } from "next";
import { LegalEmail, LegalLink, LegalPage, LegalSection } from "@/components/content/LegalPage";
import { createPageMetadata } from "@/lib/site-metadata";

export const metadata: Metadata = createPageMetadata({
  title: "Terms of Service | OpeningSignal",
  description: "The rules for using OpeningSignal: paying, canceling, how you may use leads, and what we promise.",
  path: "/terms",
  openGraphTitle: "OpeningSignal Terms of Service",
});

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      summary="Use leads for your own sales, and do not resell them. You can cancel at any time. There are no refunds."
      updated="December 22, 2026"
    >
      <LegalSection title="Our agreement">
        <p>
          These terms are an agreement between you and OpeningSignal, Inc. (“we”). By using OpeningSignal, you agree
          to them. If you sign up for a company, you agree for that company. If you signed a separate contract with
          us, that contract comes first.
        </p>
      </LegalSection>

      <LegalSection title="Your account">
        <ul>
          <li>You must be 18 or older.</li>
          <li>Each person needs their own login.</li>
          <li>Keep your password and API keys private. You are responsible for what happens in your account.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Paying and canceling" id="billing">
        <ul>
          <li>You see the price before you subscribe. Tax may be added.</li>
          <li>If your plan has a free trial, we charge your card when it ends, unless you cancel first.</li>
          <li>Your plan renews every month or year, and we charge your card each time, until you cancel.</li>
          <li>
            To cancel, open Settings, then “Manage subscription”, or email <LegalEmail subject="Cancel my plan" />.
            You keep access until the end of the time you paid for.
          </li>
          <li>
            <strong>No refunds.</strong> All payments are final, unless the law requires a refund. If we charge you
            by mistake, we will correct it.
          </li>
          <li>We will email you at least 30 days before your price changes.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Using leads" id="leads">
        <p>
          You may use leads for your own company’s sales and marketing. You may keep using the leads you exported
          after you cancel.
        </p>
        <p>You may not:</p>
        <ul>
          <li>Resell, publish or share leads outside your company</li>
          <li>Use our data to build a competing product</li>
          <li>Copy our data with bots, share logins, or get around plan limits</li>
          <li>Use leads to harass, trick or discriminate against anyone</li>
          <li>Use leads to decide if someone gets credit, insurance, a job or housing</li>
          <li>Hack or overload the service</li>
        </ul>
      </LegalSection>

      <LegalSection title="Contacting people">
        <p>
          You are responsible for the calls, texts and emails you send. Follow the law, including Do Not Call and
          spam rules. A phone number or email in a lead does not mean the person agreed to hear from you. If someone
          asks you to stop, stop.
        </p>
      </LegalSection>

      <LegalSection title="Mistakes in leads">
        <p>
          Leads come from public records, websites and data companies, and we use AI to help write them. Some details
          will be wrong, missing or out of date. Opening dates are estimates. Check important facts yourself.
        </p>
      </LegalSection>

      <LegalSection title="Your data and other tools">
        <p>
          You own the notes and records you add, and you let us use them to run OpeningSignal for you. We own the
          service and the lead database.
        </p>
        <p>
          If you connect another tool, such as a CRM or an AI agent, we share data with it as you direct. We are not
          responsible for that tool.
        </p>
      </LegalSection>

      <LegalSection title="Closing your account">
        <p>
          You can leave at any time. We may pause or close an account that breaks these terms, does not pay, or puts
          others at risk.
        </p>
      </LegalSection>

      <LegalSection title="What we are responsible for">
        <p>
          We work to keep OpeningSignal accurate and online, but we provide it “as is”, with no warranties of any
          kind. We do not promise that you will make a sale.
        </p>
        <p>
          The most we can owe you is what you paid us in the 12 months before the problem. Neither of us owes the
          other for lost profits or other indirect losses.
        </p>
        <p>
          If you misuse leads or break the law, and someone makes a claim against us because of it, you will pay our
          reasonable costs.
        </p>
        <p>These limits apply as far as the law allows.</p>
      </LegalSection>

      <LegalSection title="If we disagree">
        <p>
          Email us first, and we will try to fix it. California law applies. Any lawsuit must be filed in a state or
          federal court in Los Angeles County, California.
        </p>
      </LegalSection>

      <LegalSection title="Changes and questions">
        <p>
          We will email you at least 30 days before an important change to these terms. If you keep using
          OpeningSignal after that, you accept the change.
        </p>
        <p>
          Read our <LegalLink href="/privacy-policy">Privacy Policy</LegalLink> to see how we handle personal
          information. Questions? Email <LegalEmail />.
        </p>
      </LegalSection>
    </LegalPage>
  );
}

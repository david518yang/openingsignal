import type { Metadata } from "next";
import { LegalEmail, LegalLink, LegalPage, LegalSection } from "@/components/content/LegalPage";
import { createPageMetadata } from "@/lib/site-metadata";

export const metadata: Metadata = createPageMetadata({
  title: "Terms of Service | OpeningSignal",
  description: "The terms for using OpeningSignal, including billing, cancellation and how you may use leads.",
  path: "/terms",
  openGraphTitle: "OpeningSignal Terms of Service",
});

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      summary="These terms are an agreement between you and OpeningSignal, Inc. (“we”), and using the service means you accept them."
      updated="December 22, 2026"
    >
      <LegalSection title="Your account">
        <p>
          You must be at least 18, and if you sign up for a company, you confirm that you can accept these terms on its
          behalf. Each person needs their own login. Please keep your password and API keys private, as you are
          responsible for activity under your account.
        </p>
      </LegalSection>

      <LegalSection title="Billing and cancellation" id="billing">
        <p>
          Plans renew automatically each month or year at the price shown when you subscribe, plus any tax, until you
          cancel. If your plan includes a free trial, we charge your card when it ends unless you cancel first. We will
          email you at least 30 days before any price change.
        </p>
        <p>
          You can cancel at any time in Settings under “Manage subscription” or by emailing{" "}
          <LegalEmail subject="Cancel my plan" />, and you will keep access through the period you have paid for.{" "}
          <strong>We do not offer refunds</strong> unless the law requires one, but we will gladly correct any billing
          error.
        </p>
      </LegalSection>

      <LegalSection title="Using leads" id="leads">
        <p>
          You may use leads for your own company’s sales and marketing, and keep the ones you exported after you cancel.
          We ask that you do not:
        </p>
        <ul>
          <li>Resell, publish or share leads outside your company</li>
          <li>Use our data to build a competing product</li>
          <li>Scrape our data, share logins or work around plan limits</li>
          <li>Use leads to harass, mislead or discriminate against anyone</li>
          <li>
            Use leads to decide on credit, insurance, employment, housing or anything else covered by the Fair Credit
            Reporting Act
          </li>
          <li>Interfere with the security or performance of the service</li>
        </ul>
        <p>
          When you contact people, you are responsible for following the law, including Do Not Call, text message and
          email rules. Appearing in a lead does not mean someone has agreed to be contacted, so please honor any request
          to stop.
        </p>
      </LegalSection>

      <LegalSection title="Accuracy">
        <p>
          Leads come from public records, websites and data companies, and are prepared with the help of AI. Details can
          be incomplete or out of date, and opening dates are estimates, so please confirm anything important.
        </p>
      </LegalSection>

      <LegalSection title="Ownership and connected tools">
        <p>
          You own the information you add, and you allow us to use it to provide the service. We own the service and its
          lead database, and may freely use any suggestions you send us. If you connect a CRM or other tool, we exchange
          data with it as you direct, but we are not responsible for how it works.
        </p>
      </LegalSection>

      <LegalSection title="Suspension">
        <p>
          We may suspend or close an account that breaks these terms, is unpaid, or puts others at risk. When we
          reasonably can, we will contact you first.
        </p>
      </LegalSection>

      <LegalSection title="Liability">
        <p>
          We work hard to keep the service accurate and available, but we provide it “as is”, without warranties of any
          kind, express or implied, including merchantability, fitness for a particular purpose and non-infringement.
        </p>
        <p>
          Our total liability is limited to what you paid us in the 12 months before the claim, and neither of us is
          liable to the other for lost profits or indirect losses. If your use of leads, or a breach of these terms or
          the law, leads to a claim against us, you agree to cover our reasonable costs. These limits apply as far as
          the law allows.
        </p>
      </LegalSection>

      <LegalSection title="Disputes and changes">
        <p>
          If something is wrong, please email us first so we can try to resolve it. California law governs these terms,
          and any lawsuit must be brought in the state or federal courts in Los Angeles County.
        </p>
        <p>
          We will email you at least 30 days before any important change to these terms, and continuing to use the
          service after that means you accept it. If part of these terms cannot be enforced, the rest still applies, and
          any signed contract between us takes priority.
        </p>
        <p>
          Please also see our <LegalLink href="/privacy-policy">Privacy Policy</LegalLink>. For questions, email{" "}
          <LegalEmail />.
        </p>
      </LegalSection>
    </LegalPage>
  );
}

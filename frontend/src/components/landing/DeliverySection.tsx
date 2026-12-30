import CrmSyncAnimation from "./CrmSyncAnimation";
import NewsletterAnimation from "./NewsletterAnimation";
import RetailLeadsAnimation from "./RetailLeadsAnimation";

const H3 = "text-xl font-semibold leading-tight text-[#17211c] sm:text-2xl";
const BODY = "mt-2 max-w-[48ch] text-pretty text-base leading-relaxed text-[#4e584f]";

export default function DeliverySection() {
  return (
    <section className="px-4 py-20 sm:px-6 sm:py-28 lg:px-10 xl:px-14" aria-labelledby="delivery-heading">
      <div className="mx-auto max-w-[1160px]">
        <h2
          id="delivery-heading"
          className="max-w-[20ch] text-balance text-[2rem] font-semibold leading-[1.06] text-[#17211c] sm:text-5xl"
        >
          Your reps don&rsquo;t need another tab to check.
        </h2>

        <div className="mt-10 grid gap-12 lg:grid-cols-12 lg:gap-10">
          <div className="min-w-0 lg:col-span-6">
            <h3 className={H3}>A weekly email for each territory</h3>
            <p className={BODY}>New openings, changed timelines and fresh evidence, sorted by who to call first.</p>
            <div className="mt-6">
              <NewsletterAnimation />
            </div>
          </div>
          <div className="min-w-0 lg:col-span-6 lg:mt-24">
            <h3 className={H3}>One click into your CRM</h3>
            <p className={BODY}>
              We create the deal and the owner contact in Salesforce, HubSpot, Freshworks or Twenty.
            </p>
            <div className="mt-6">
              <CrmSyncAnimation />
            </div>
          </div>
        </div>

        <div className="mt-20 border-t border-[#ded7ca] pt-14 sm:mt-24">
          <div className="max-w-[44rem]">
            <h2 className="text-balance text-3xl font-semibold leading-[1.1] text-[#17211c] sm:text-4xl">
              Sell to shops, gyms and salons too?
            </h2>
            <p className="mt-3 max-w-[56ch] text-pretty text-base leading-relaxed text-[#4e584f] sm:text-lg">
              The same records announce grocery stores, bottle shops, gas stations and fitness studios. You get them with
              the same evidence and timing.
            </p>
          </div>
          <div className="mt-8 [&>div]:max-w-none">
            <RetailLeadsAnimation />
          </div>
        </div>
      </div>
    </section>
  );
}

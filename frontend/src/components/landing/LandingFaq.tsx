import { SITE_FAQS } from "@/lib/site-faq";
import { MoreHorizontal, Plus } from "lucide-react";
import Link from "next/link";

/** The questions a buyer asks before a demo. The rest are on /faq. */
const QUESTIONS = [
  "Where does the data come from?",
  "Can I get the owner's phone number and email?",
  "What geographies do you cover?",
  "How much does OpeningSignal cost?",
];

const faqs = SITE_FAQS.filter((faq) => QUESTIONS.includes(faq.question));

export default function LandingFaq() {
  return (
    <section className="border-t border-[#ded7ca] px-4 py-20 sm:px-6 sm:py-24 lg:px-10 xl:px-14" aria-labelledby="landing-faq-heading">
      <div className="mx-auto grid max-w-[1160px] gap-8 lg:grid-cols-12 lg:gap-10">
        <div className="lg:col-span-4">
          <h2 id="landing-faq-heading" className="text-3xl font-semibold leading-[1.1] text-[#17211c] sm:text-4xl">
            FAQ
          </h2>
        </div>
        <div className="lg:col-span-8">
          {faqs.map((faq) => (
            <details key={faq.question} name="landing-faq" className="group border-b border-[#ded7ca] first:border-t">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-4 text-left text-[17px] font-semibold text-[#17211c] outline-offset-2 focus-visible:outline-2 focus-visible:outline-[#047857] sm:text-lg [&::-webkit-details-marker]:hidden">
                {faq.question}
                <Plus
                  className="h-5 w-5 shrink-0 text-[#047857] transition-transform duration-200 group-open:rotate-45 motion-reduce:transition-none"
                  aria-hidden="true"
                />
              </summary>
              <p className="max-w-[68ch] text-pretty pb-5 text-base leading-relaxed text-[#4e584f]">{faq.answer}</p>
            </details>
          ))}
          <Link
            href="/faq"
            aria-label="See all questions"
            className="mt-2 inline-flex h-11 items-center text-[#047857] outline-offset-2 hover:text-[#065f46] focus-visible:outline-2 focus-visible:outline-[#047857]"
          >
            <MoreHorizontal className="h-7 w-7" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}

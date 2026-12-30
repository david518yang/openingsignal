import { SITE_FAQS } from "@/lib/site-faq";
import { Plus } from "lucide-react";
import Link from "next/link";

/** The questions a buyer asks before a demo. The rest are on /faq. */
const QUESTIONS = [
  "Where does the data come from?",
  "Can I get the owner's phone number and email?",
  "What geographies do you cover?",
  "How much does OpeningSignal cost?",
  "How is OpeningSignal different from DineTracer or a lead list?",
];

const faqs = SITE_FAQS.filter((faq) => QUESTIONS.includes(faq.question));

export default function LandingFaq() {
  return (
    <section className="border-t border-[#ded7ca] px-4 py-20 sm:px-6 sm:py-24 lg:px-10 xl:px-14" aria-labelledby="landing-faq-heading">
      <div className="mx-auto grid max-w-[1160px] gap-8 lg:grid-cols-12 lg:gap-10">
        <div className="lg:col-span-4">
          <h2 id="landing-faq-heading" className="text-3xl font-semibold leading-[1.1] text-[#17211c] sm:text-4xl">
            Before you book
          </h2>
          <Link
            href="/faq"
            className="mt-3 inline-block text-base font-medium text-[#047857] underline decoration-[#047857]/40 underline-offset-4 hover:decoration-[#047857]"
          >
            Read all questions
          </Link>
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
        </div>
      </div>
    </section>
  );
}

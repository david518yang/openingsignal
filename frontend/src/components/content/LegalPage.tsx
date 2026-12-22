import type { ReactNode } from "react";
import { ContentShell, PageIntro } from "@/components/content/ContentPage";

export const LEGAL_EMAIL = "support@openingsignal.com";

const linkClass = "text-slate-900 underline decoration-slate-400 underline-offset-4 hover:decoration-slate-900";

/** Shared frame for the privacy policy and the terms: title, short answer, date, sections. */
export function LegalPage({ title, summary, updated, children }: {
  title: string;
  summary: string;
  updated: string;
  children: ReactNode;
}) {
  return (
    <ContentShell>
      <PageIntro h1={title} answer={summary} meta={`Last updated ${updated}`} />
      {children}
    </ContentShell>
  );
}

export function LegalSection({ title, id, children }: { title: string; id?: string; children: ReactNode }) {
  return (
    <section id={id} className="mt-10 scroll-mt-28">
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      <div className="mt-3 space-y-3 leading-relaxed text-slate-700 [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5">
        {children}
      </div>
    </section>
  );
}

export function LegalLink({ href, children }: { href: string; children: ReactNode }) {
  return <a href={href} className={linkClass}>{children}</a>;
}

export function LegalEmail({ subject }: { subject?: string }) {
  const query = subject ? `?subject=${encodeURIComponent(subject)}` : "";

  return <LegalLink href={`mailto:${LEGAL_EMAIL}${query}`}>{LEGAL_EMAIL}</LegalLink>;
}

export function LegalAddress() {
  return (
    <address className="not-italic">
      OpeningSignal, Inc.<br />
      627 Knight Way<br />
      La Cañada, CA 91011<br />
      United States
    </address>
  );
}

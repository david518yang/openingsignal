import { render } from "@react-email/components";
import ReferralInvite from "@/emails/referral-invite";
import { buildReferralDemoUrl } from "@/lib/demo-links";

export const dynamic = "force-dynamic";

/** Preview of the Resend referral invite email. */
export default async function ReferralEmailPreviewPage() {
  const html = await render(
    ReferralInvite({
      referrerEmail: "matt@openingsignal.com",
      demoUrl: buildReferralDemoUrl("abcd1234abcd1234"),
      openPixelUrl: "https://www.openingsignal.com/api/referrals/track?t=abcd1234abcd1234",
    })
  );

  return (
    <main className="min-h-screen bg-slate-200 py-8">
      <div
        className="mx-auto max-w-[680px]"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </main>
  );
}

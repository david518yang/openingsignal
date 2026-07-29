import { render } from "@react-email/components";
import ReferralInvite from "@/emails/referral-invite";

export const dynamic = "force-dynamic";

/** Static HTML preview of the Resend referral invite email. */
export default async function ReferralEmailPreviewPage() {
  const html = await render(
    ReferralInvite({
      referrerName: "Matt",
      referrerEmail: "matt@openingsignal.com",
      referralUrl: "https://openingsignal.com/sign-up?ref=abcd1234abcd1234",
      openPixelUrl: "https://openingsignal.com/api/referrals/track?t=abcd1234abcd1234",
    })
  );

  return (
    <main className="min-h-screen bg-slate-200 py-8">
      <div className="mx-auto mb-4 max-w-[560px] px-4 text-center text-sm text-slate-600">
        Preview of the Resend email a referred person receives
      </div>
      <div
        className="mx-auto max-w-[680px]"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </main>
  );
}

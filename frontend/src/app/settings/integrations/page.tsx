import Link from "next/link";
import SalesforceIntegration from "@/components/integrations/SalesforceIntegration";

export default function IntegrationsPage() {
  return <main className="min-h-screen bg-muted px-4 pb-16 pt-28"><div className="mx-auto max-w-2xl space-y-5">
    <Link href="/settings" className="text-sm text-slate-500 hover:text-slate-900">← Settings</Link>
    <h1 className="text-2xl font-semibold text-slate-900">Integrations</h1>
    <SalesforceIntegration />
  </div></main>;
}

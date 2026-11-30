// Public callback path registered for api.openingsignal.com.
// The API hostname must route this path to this Next.js application.
export { GET } from "@/app/api/integrations/salesforce/callback/route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

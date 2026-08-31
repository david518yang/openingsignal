import { NextResponse } from "next/server";

import { requireAdminUser } from "@/lib/require-admin";
import { normalizeZipList } from "@/lib/newsletter/territory-lead";
import { createServiceRoleClient } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await requireAdminUser(request);
  if (!auth.ok) return auth.response;

  const supabase = createServiceRoleClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("user_id, email, company_name, zipcodes, tier")
    .order("email", { ascending: true })
    .limit(400);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const subscribers = (data ?? [])
    .map((row) => {
      const zips = normalizeZipList(row.zipcodes);
      return {
        userId: String(row.user_id ?? ""),
        email: typeof row.email === "string" ? row.email : "",
        companyName: typeof row.company_name === "string" ? row.company_name : "",
        zipCount: zips.length,
        zips,
      };
    })
    .filter((row) => row.userId && row.email);

  return NextResponse.json({ subscribers });
}

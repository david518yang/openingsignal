import { NextRequest } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase-server";
import { serveRetailPhoto } from "@/lib/retail-photo-proxy";

export const dynamic = "force-dynamic";

/**
 * `<img>` cannot send our bearer token, so this is open by unguessable photo
 * id, like the public media URLs food photos use.
 */
export async function GET(_request: NextRequest, { params }: { params: { id: string } }) {
  return serveRetailPhoto(params.id, { getSupabase: createServiceRoleClient });
}

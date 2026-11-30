import { redirect } from "next/navigation";

// Preserve existing OAuth returns and bookmarks while keeping settings in one place.
export default function IntegrationsPage({ searchParams }: {
  searchParams: { salesforce?: string | string[]; hubspot?: string | string[] };
}) {
  const params = new URLSearchParams();

  if (typeof searchParams.salesforce === "string")
    params.set("salesforce", searchParams.salesforce);

  if (typeof searchParams.hubspot === "string")
    params.set("hubspot", searchParams.hubspot);
  const query = params.toString() ? `?${params}` : "";
  redirect(`/settings${query}#integrations`);
}

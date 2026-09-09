import { redirect } from "next/navigation";

// Preserve existing OAuth returns and bookmarks while keeping settings in one place.
export default function IntegrationsPage({ searchParams }: {
  searchParams: { salesforce?: string | string[] };
}) {
  const result = searchParams.salesforce;
  const query = typeof result === "string" ? `?${new URLSearchParams({ salesforce: result })}` : "";
  redirect(`/settings${query}#integrations`);
}

import type { Metadata } from "next";
import EngagementDashboard from "./EngagementDashboard";

export const metadata: Metadata = {
  title: "Customer engagement",
  robots: { index: false, follow: false },
};

export default function AdminEngagementPage() {
  return <EngagementDashboard />;
}

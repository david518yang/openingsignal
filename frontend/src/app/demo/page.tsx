import { redirect } from "next/navigation";
import { CALENDLY_DEMO_URL } from "@/lib/demo-links";

export default function DemoPage() {
  redirect(CALENDLY_DEMO_URL);
}

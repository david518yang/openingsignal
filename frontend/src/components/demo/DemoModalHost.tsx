"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { DEMO_PATH, DEMO_SCHEDULED_PATH } from "@/lib/demo-booking/navigation";

const DemoBookingDialog = dynamic(() => import("./DemoBookingDialog"), {
  ssr: false,
  loading: () => null,
});

/** The URL is the open state: the modal shows on /demo, then shows the booking on /demo/scheduled. */
export default function DemoModalHost() {
  const pathname = usePathname();
  const isScheduled = pathname === DEMO_SCHEDULED_PATH;

  return isScheduled || pathname === DEMO_PATH ? <DemoBookingDialog isScheduled={isScheduled} /> : null;
}

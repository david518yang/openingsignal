"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { DEMO_PATH } from "@/lib/demo-booking/navigation";

const DemoBookingDialog = dynamic(() => import("./DemoBookingDialog"), {
  ssr: false,
  loading: () => null,
});

/** The URL is the open state: the modal shows whenever the path is /demo. */
export default function DemoModalHost() {
  return usePathname() === DEMO_PATH ? <DemoBookingDialog /> : null;
}

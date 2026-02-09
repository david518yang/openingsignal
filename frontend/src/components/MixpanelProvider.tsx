"use client";

import { useEffect } from "react";
import { initMixpanel, captureSource } from "@/lib/mixpanel";

export default function MixpanelProvider() {
  useEffect(() => {
    initMixpanel();
    captureSource();
  }, []);

  return null;
}

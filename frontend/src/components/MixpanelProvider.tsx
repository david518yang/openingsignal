"use client";

import { useEffect } from "react";
import { initMixpanel, captureSource, trackEvent } from "@/lib/mixpanel";

export default function MixpanelProvider() {
  useEffect(() => {
    initMixpanel();
    captureSource();
    trackEvent("Session Started", {
      page: window.location.pathname,
      referrer: document.referrer,
    });
  }, []);

  return null;
}

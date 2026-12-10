"use client";

import { useCallback, useEffect } from "react";
import dynamic from "next/dynamic";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

// Lazy-load the Radix Dialog wrapper + SettingsPanel only when `?settings=1` is open.
const SettingsModalDialog = dynamic(() => import("./SettingsModalDialog"), {
  ssr: false,
  loading: () => null,
});

export default function SettingsModalHost() {
  const pathname = usePathname() || "/";
  const searchParams = useSearchParams();
  const router = useRouter();

  const isOpen = searchParams.get("settings") === "1";

  const handleClose = useCallback(() => {
    const nextParams = new URLSearchParams(searchParams.toString());
    nextParams.delete("settings");
    const nextQuery = nextParams.toString();
    const nextLocation = nextQuery ? `${pathname}?${nextQuery}` : pathname;
    router.replace(nextLocation, { scroll: false });
  }, [pathname, router, searchParams]);

  useEffect(() => {
    if (!isOpen) return;

    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        handleClose();
      }
    };

    window.addEventListener("keydown", handleEsc);

    return () => window.removeEventListener("keydown", handleEsc);
  }, [handleClose, isOpen]);

  if (!isOpen) return null;

  return <SettingsModalDialog onClose={handleClose} />;
}

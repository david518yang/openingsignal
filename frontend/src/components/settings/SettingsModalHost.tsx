"use client";

import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import SettingsPanel from "./SettingsPanel";

export default function SettingsModalHost() {
  const pathname = usePathname() || "/";
  const searchParams = useSearchParams();
  const router = useRouter();

  const isOpen = searchParams.get("settings") === "1";

  const handleClose = () => {
    const nextParams = new URLSearchParams(searchParams.toString());
    nextParams.delete("settings");
    const nextQuery = nextParams.toString();
    const nextLocation = nextQuery ? `${pathname}?${nextQuery}` : pathname;
    router.replace(nextLocation, { scroll: false });
  };

  useEffect(() => {
    if (!isOpen) return;

    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        handleClose();
      }
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [isOpen, searchParams]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/55 p-4"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-4xl"
        onClick={(event) => event.stopPropagation()}
      >
        <SettingsPanel onClose={handleClose} />
      </div>
    </div>
  );
}

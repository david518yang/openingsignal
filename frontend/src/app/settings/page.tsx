"use client";

import SettingsPanel from "@/components/settings/SettingsPanel";

export default function SettingsPage() {
  return (
    <div className="min-h-screen bg-[#eceff4] px-4 pt-28 pb-16">
      <div className="mx-auto max-w-2xl">
        <SettingsPanel />
      </div>
    </div>
  );
}

"use client";

import SettingsPanel from "@/components/settings/SettingsPanel";

export default function SettingsPage() {
  return (
    <main className="min-h-screen bg-slate-50 px-4 pb-16 pt-24 sm:pt-28">
      <div className="mx-auto max-w-2xl">
        <SettingsPanel />
      </div>
    </main>
  );
}

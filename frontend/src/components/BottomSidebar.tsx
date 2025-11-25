"use client";

import { UserButton } from "@clerk/nextjs";
import { Settings } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

export default function BottomSidebar() {
  const [showSettings, setShowSettings] = useState(false);

  return (
    <div className="fixed bottom-0 left-0 top-0 w-20 border-r border-border bg-background flex flex-col items-center justify-between py-8 z-50">
      {/* Empty space at top */}
      <div></div>

      {/* Settings and User Button at bottom */}
      <div className="flex flex-col items-center gap-6">
        <Link
          href="/settings"
          className="flex h-10 w-10 items-center justify-center rounded-lg border border-border hover:bg-secondary transition-colors"
          title="Settings"
        >
          <Settings className="h-5 w-5" />
        </Link>

        <div className="flex justify-center">
          <UserButton
            appearance={{
              elements: {
                userButtonAvatarBox: "h-10 w-10",
              },
            }}
          />
        </div>
      </div>
    </div>
  );
}

"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { LogOut, Settings } from "lucide-react";

export default function PricingAccountMenu({
  userAvatarUrl,
  userEmail,
  onClearAvatar,
  onOpenSettings,
}: {
  userAvatarUrl: string | null;
  userEmail: string | null;
  onClearAvatar: () => void;
  onOpenSettings: () => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="fixed bottom-6 right-6 z-[60] h-12 w-12 overflow-hidden rounded-full border-slate-200 bg-white p-0 shadow-lg hover:bg-slate-50"
          title="Account"
        >
          <Avatar className="h-full w-full border-0">
            {userAvatarUrl ? (
              <AvatarImage
                src={userAvatarUrl}
                alt="User avatar"
                referrerPolicy="no-referrer"
                onError={onClearAvatar}
              />
            ) : null}
            <AvatarFallback className="bg-white text-sm font-semibold text-slate-700">
              {(userEmail?.[0] || "U").toUpperCase()}
            </AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" side="top" className="z-[80] w-44">
        <DropdownMenuItem onSelect={onOpenSettings}>
          <Settings className="h-4 w-4" />
          Settings
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => {
            void (async () => {
              try {
                localStorage.removeItem("os_ref");
                const { getSupabaseClient } = await import("@/lib/supabase-client");
                const supabase = getSupabaseClient();

                if (supabase) {
                  await supabase.auth.signOut({ scope: "local" });
                }
              } catch {
                // ignore
              } finally {
                window.location.assign("/");
              }
            })();
          }}
        >
          <LogOut className="h-4 w-4" />
          Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

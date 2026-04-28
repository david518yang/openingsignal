import { Suspense } from "react";
import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import BottomSidebar from "../components/BottomSidebar";
import MixpanelProvider from "../components/MixpanelProvider";
import { ProfileInitializer } from "../components/ProfileInitializer";
import { TransitionProvider } from "../components/TransitionProvider";
import SettingsModalHost from "../components/settings/SettingsModalHost";
import { TooltipProvider } from "../components/ui/tooltip";
import { Toaster } from "../components/ui/sonner";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-sans",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "OpeningSignal",
  description:
    "Find upcoming restaurant openings in Los Angeles with POS sales opportunities",
  icons: {
    icon: [
      {
        url: "/icon.svg",
        type: "image/svg+xml",
      },
    ],
    shortcut: "/icon.svg",
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body
        className={`${inter.variable} ${jetbrainsMono.variable} min-h-screen bg-background font-sans antialiased`}
      >
        <Suspense fallback={null}>
          <MixpanelProvider />
        </Suspense>
        <TransitionProvider>
          <TooltipProvider delayDuration={300}>
            <ProfileInitializer>
              <Suspense fallback={null}>
                <SettingsModalHost />
              </Suspense>
              <Suspense fallback={null}>
                <BottomSidebar />
              </Suspense>
              <Toaster />
              {children}
            </ProfileInitializer>
          </TooltipProvider>
        </TransitionProvider>
      </body>
    </html>
  );
}

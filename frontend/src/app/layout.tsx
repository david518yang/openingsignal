import { Suspense } from "react";
import type { Metadata } from "next";
import BottomSidebar from "../components/BottomSidebar";
import MixpanelProvider from "../components/MixpanelProvider";
import { ProfileInitializer } from "../components/ProfileInitializer";
import { TransitionProvider } from "../components/TransitionProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Restaurant Finder - LA Opening Tracker",
  description:
    "Find upcoming restaurant openings in Los Angeles with POS sales opportunities",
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
      <head>
        {/* CSP is set in next.config.js headers */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-background font-sans antialiased">
        <Suspense fallback={null}>
          <MixpanelProvider />
        </Suspense>
        <TransitionProvider>
          <ProfileInitializer>
            <BottomSidebar />
            <main>{children}</main>
          </ProfileInitializer>
        </TransitionProvider>
      </body>
    </html>
  );
}

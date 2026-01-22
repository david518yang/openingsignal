import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import BottomSidebar from "../components/BottomSidebar";
import { ProfileInitializer } from "../components/ProfileInitializer";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
});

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
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <head>
        {/* CSP is set in next.config.js headers */}
      </head>
      <body className="min-h-screen bg-background font-sans antialiased">
        <ProfileInitializer>
          <BottomSidebar />
          <main>{children}</main>
        </ProfileInitializer>
      </body>
    </html>
  );
}

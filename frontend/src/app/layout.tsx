import type { Metadata } from "next";
import { DM_Sans, JetBrains_Mono } from "next/font/google";
import BottomSidebar from "../components/BottomSidebar";
import "./globals.css";

const dmSans = DM_Sans({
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
    <html lang="en" className={`${dmSans.variable} ${jetbrainsMono.variable}`}>
      <head>
        {/* CSP is set in next.config.js headers */}
      </head>
      <body className="min-h-screen bg-background font-sans antialiased">
        <BottomSidebar />
        <main>{children}</main>
      </body>
    </html>
  );
}

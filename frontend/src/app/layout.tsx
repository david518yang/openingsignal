import type { Metadata } from "next";
import { DM_Sans, JetBrains_Mono } from "next/font/google";
import BottomSidebar from "../components/BottomSidebar";
import { SupabaseProvider } from "../components/SupabaseProvider";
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
    <SupabaseProvider>
      <html
        lang="en"
        className={`${dmSans.variable} ${jetbrainsMono.variable}`}
      >
        <body className="min-h-screen bg-background font-sans antialiased">
          <BottomSidebar />
          <main>{children}</main>
        </body>
      </html>
    </SupabaseProvider>
  );
}

import type { Metadata } from "next";
import { IBM_Plex_Sans, JetBrains_Mono } from "next/font/google";
import {
  ClerkProvider,
  SignedIn,
} from "@clerk/nextjs";
import BottomSidebar from "../components/BottomSidebar";
import "./globals.css";

const ibmPlexSans = IBM_Plex_Sans({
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
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ClerkProvider>
      <html lang="en" className={`${ibmPlexSans.variable} ${jetbrainsMono.variable}`}>
        <body className="font-sans antialiased">
          <SignedIn>
            <BottomSidebar />
          </SignedIn>
          <main className="bg-background">{children}</main>
        </body>
      </html>
    </ClerkProvider>
  );
}

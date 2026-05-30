import { Suspense } from "react";
import { Analytics } from "@vercel/analytics/next";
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

const configuredSiteUrl = process.env.NEXT_PUBLIC_APP_URL;
const siteUrl = configuredSiteUrl?.startsWith("https://")
  ? configuredSiteUrl
  : "https://openingsignal.com";
const siteDescription =
  "Find upcoming restaurant openings in Los Angeles with POS sales opportunities";
const faviconSvg = "/icon.svg";
const faviconPng = "/favicon-192.png";
const appleTouchIcon = "/apple-touch-icon.png";
const googleAnalyticsId = "G-CY3FVLJFQ6";
const googleAnalyticsScript = `
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
  gtag('config', '${googleAnalyticsId}');
`;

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
  metadataBase: new URL(siteUrl),
  title: "OpeningSignal",
  description: siteDescription,
  alternates: {
    canonical: "/",
  },
  icons: {
    icon: [
      {
        url: faviconSvg,
        type: "image/svg+xml",
      },
      {
        url: faviconPng,
        type: "image/png",
        sizes: "192x192",
      },
    ],
    shortcut: faviconSvg,
    apple: [
      {
        url: appleTouchIcon,
        type: "image/png",
        sizes: "180x180",
      },
    ],
  },
  openGraph: {
    title: "OpeningSignal",
    description: siteDescription,
    url: "/",
    siteName: "OpeningSignal",
    type: "website",
    images: [
      {
        url: faviconPng,
        width: 192,
        height: 192,
        alt: "OpeningSignal",
      },
    ],
  },
  twitter: {
    card: "summary",
    title: "OpeningSignal",
    description: siteDescription,
    images: [faviconPng],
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
    <html lang="en" translate="no" className="notranslate">
      <head>
        <meta name="google" content="notranslate" />
        <script
          async
          src={`https://www.googletagmanager.com/gtag/js?id=${googleAnalyticsId}`}
        />
        <script
          dangerouslySetInnerHTML={{ __html: googleAnalyticsScript }}
        />
      </head>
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
        <Analytics />
      </body>
    </html>
  );
}

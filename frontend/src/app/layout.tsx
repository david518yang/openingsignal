import { Suspense } from "react";
import { Analytics } from "@vercel/analytics/next";
import type { Metadata } from "next";
import localFont from "next/font/local";
import Script from "next/script";
import BottomSidebar from "../components/BottomSidebar";
import MixpanelProvider from "../components/MixpanelProvider";
import { ProfileInitializer } from "../components/ProfileInitializer";
import { TransitionProvider } from "../components/TransitionProvider";
import SettingsModalHost from "../components/settings/SettingsModalHost";
import { TooltipProvider } from "../components/ui/tooltip";
import { Toaster } from "../components/ui/sonner";
import { SalesforceSessionProvider } from "../components/integrations/useSalesforceEligibility";
import {
  DEFAULT_SITE_DESCRIPTION,
  SITE_NAME,
  SITE_URL,
} from "@/lib/site-metadata";
import { GA4_MEASUREMENT_ID } from "@/lib/analytics-core";
import "./globals.css";

const siteDescription = DEFAULT_SITE_DESCRIPTION;
const faviconSvg = "/icon.svg";
const faviconPng = "/favicon-192.png";
const appleTouchIcon = "/apple-touch-icon.png";
const googleAnalyticsId = GA4_MEASUREMENT_ID;

const googleAnalyticsScript = `
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
  gtag('config', '${googleAnalyticsId}');
`;

// Self-hosted (latin, variable weight) so a build never depends on a live
// Google Fonts fetch. next/font/google failed a production build on
// 2026-11-25 when Google returned an unexpected font URL.
const inter = localFont({
  src: "./fonts/inter-latin-var.woff2",
  weight: "400 700",
  display: "swap",
  variable: "--font-sans",
});

const jetbrainsMono = localFont({
  src: "./fonts/jetbrains-mono-latin-var.woff2",
  weight: "400 600",
  display: "swap",
  variable: "--font-mono",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: SITE_NAME,
  description: siteDescription,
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
    title: SITE_NAME,
    description: siteDescription,
    siteName: SITE_NAME,
    type: "website",
    images: [
      {
        url: faviconPng,
        width: 192,
        height: 192,
        alt: SITE_NAME,
      },
    ],
  },
  twitter: {
    card: "summary",
    title: SITE_NAME,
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
              <SalesforceSessionProvider>
              <Suspense fallback={null}>
                <SettingsModalHost />
              </Suspense>
              <Suspense fallback={null}>
                <BottomSidebar />
              </Suspense>
              <Toaster />
              {children}
              </SalesforceSessionProvider>
            </ProfileInitializer>
          </TooltipProvider>
        </TransitionProvider>
        <Analytics />
        {/* Only ship GA in production so localhost/dev traffic never lands in the property. */}
        {process.env.NODE_ENV === "production" ? (
          <>
            <Script
              id="google-analytics-loader"
              src={`https://www.googletagmanager.com/gtag/js?id=${googleAnalyticsId}`}
              strategy="lazyOnload"
            />
            <Script id="google-analytics-config" strategy="lazyOnload">
              {googleAnalyticsScript}
            </Script>
          </>
        ) : null}
      </body>
    </html>
  );
}

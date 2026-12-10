/** @type {import('next').NextConfig} */
const path = require('path');
const { withSentryConfig } = require('@sentry/nextjs');

const nextConfig = {
  eslint: {
    // Our current ESLint dependency tree is not compatible with Next 14's build-time lint runner.
    // We still keep `npm run lint` available for local linting, but don't block production builds.
    ignoreDuringBuilds: true,
  },
  images: {
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 2592000,
  },
  experimental: {
    optimizePackageImports: [
      "lucide-react",
      "framer-motion",
      "react-icons",
      "@radix-ui/react-dialog",
      "@radix-ui/react-popover",
      "@radix-ui/react-select",
      "@radix-ui/react-tooltip",
      "@radix-ui/react-tabs",
      "@radix-ui/react-accordion",
    ],
  },
  webpack: (config) => {
    config.resolve.alias = {
      ...config.resolve.alias,
      '@': path.resolve(__dirname, './src'),
    };

    return config;
  },
  async headers() {
    return [
      {
        source: '/(icons|logos|images|assets)/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=2592000, stale-while-revalidate=86400',
          },
        ],
      },
      {
        source: '/data/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=86400, stale-while-revalidate=604800',
          },
        ],
      },
      {
        // Hero map loop and posters; file names carry a version, so a new
        // recording must use a new name.
        source: '/videos/:file*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
      {
        source: '/:path*',
        headers: [
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff'
          },
          {
            key: 'X-Frame-Options',
            value: 'DENY'
          },
          {
            key: 'X-XSS-Protection',
            value: '1; mode=block'
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin'
          },
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-eval' 'unsafe-inline' 'wasm-unsafe-eval' blob: data: https://*.mapbox.com https://mapbox.com https://cdn.mxpnl.com https://www.googletagmanager.com https://va.vercel-scripts.com https://static.cloudflareinsights.com",
              "worker-src 'self' blob: data:",
              "child-src 'self' blob:",
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://*.mapbox.com https://mapbox.com",
              "style-src-elem 'self' 'unsafe-inline' https://fonts.googleapis.com https://*.mapbox.com https://mapbox.com",
              "img-src 'self' data: blob: https://*.mapbox.com https://mapbox.com https://*.googleusercontent.com https://*.google.com https://*.gstatic.com https://*.google-analytics.com https://*.cdninstagram.com https://*.fbcdn.net https://*.supabase.co https://media.openingsignal.com https://*.r2.dev https://*.loopnet.com https://images1.loopnet.com https://images2.loopnet.com https://images3.loopnet.com https://*.s3.amazonaws.com",
              "connect-src 'self' ws: wss: http://localhost:* https://*.mapbox.com https://mapbox.com https://*.tiles.mapbox.com https://api.mapbox.com https://events.mapbox.com https://*.supabase.co wss://*.supabase.co https://media.openingsignal.com https://*.r2.dev https://*.sentry.io https://*.ingest.sentry.io https://*.ingest.us.sentry.io https://api-js.mixpanel.com https://*.mxpnl.com https://www.googletagmanager.com https://*.google-analytics.com https://analytics.google.com https://www.google.com https://region1.analytics.google.com https://stats.g.doubleclick.net https://cloudflareinsights.com https://*.cloudflareinsights.com",
              "font-src 'self' data: https://fonts.gstatic.com https://fonts.googleapis.com https://*.mapbox.com https://mapbox.com",
              "frame-src 'self' blob: https://media.openingsignal.com",
            ].join('; ')
          },
        ],
      },
    ]
  },
};

// Only enable Sentry source map upload if auth token is set
const sentryOptions = {
  org: "openingsignal",
  project: "javascript-nextjs",
  silent: true,
  widenClientFileUpload: true,
  hideSourceMaps: true,
  disableLogger: true,
  // Disable source map upload if no auth token (allows build to succeed)
  sourcemaps: {
    disable: !process.env.SENTRY_AUTH_TOKEN,
  },
};

module.exports = process.env.SENTRY_AUTH_TOKEN 
  ? withSentryConfig(nextConfig, sentryOptions)
  : nextConfig;

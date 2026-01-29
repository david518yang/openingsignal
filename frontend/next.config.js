/** @type {import('next').NextConfig} */
const path = require('path');
const { withSentryConfig } = require("@sentry/nextjs");

const nextConfig = {
  eslint: {
    // Our current ESLint dependency tree is not compatible with Next 14's build-time lint runner.
    // We still keep `npm run lint` available for local linting, but don't block production builds.
    ignoreDuringBuilds: true,
  },
  experimental: {
    optimizePackageImports: ["lucide-react"],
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
              "script-src 'self' 'unsafe-eval' 'unsafe-inline' 'wasm-unsafe-eval' blob: data: https://*.mapbox.com https://mapbox.com",
              "worker-src 'self' blob: data:",
              "child-src 'self' blob:",
              "style-src 'self' 'unsafe-inline' https://*.mapbox.com https://mapbox.com",
              "img-src 'self' data: blob: https://*.mapbox.com https://mapbox.com https://*.googleusercontent.com https://*.google.com",
              "connect-src 'self' ws: wss: http://localhost:* https://*.mapbox.com https://mapbox.com https://*.tiles.mapbox.com https://api.mapbox.com https://events.mapbox.com https://*.supabase.co wss://*.supabase.co https://*.sentry.io https://*.ingest.sentry.io",
              "font-src 'self' data: https://fonts.gstatic.com https://*.mapbox.com https://mapbox.com",
              "frame-src 'self' blob:",
            ].join('; ')
          },
        ],
      },
    ]
  },
};

module.exports = withSentryConfig(nextConfig, {
  // For all available options, see:
  // https://www.npmjs.com/package/@sentry/webpack-plugin#options

  org: "openingsignal",
  project: "openingsignal",

  // Only print logs for uploading source maps in CI
  silent: !process.env.CI,

  // For all available options, see:
  // https://docs.sentry.io/platforms/javascript/guides/nextjs/manual-setup/

  // Upload a larger set of source maps for prettier stack traces (increases build time)
  widenClientFileUpload: true,

  // Automatically annotate React components to show their full name in breadcrumbs and session replay
  reactComponentAnnotation: {
    enabled: true,
  },

  // Hides source maps from generated client bundles
  hideSourceMaps: true,

  // Automatically tree-shake Sentry logger statements to reduce bundle size
  disableLogger: true,
});

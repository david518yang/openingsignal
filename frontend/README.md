# OpeningSignal Frontend

A Next.js frontend for OpeningSignal, the restaurant-opening intelligence platform. It combines a public marketing site, onboarding flows, pricing/billing, and an authenticated lead workspace with maps, filters, and restaurant detail views.

## Features

- Browse and qualify upcoming restaurant openings
- Search, filter, and sort lead lists
- Explore openings on an interactive map
- Manage onboarding, territory selection, and team setup
- Handle pricing, checkout, and settings flows
- View evidence, contacts, timeline, and lead research context

## Tech Stack

- **Next.js 14** - React framework with App Router
- **TypeScript** - Type safety
- **Tailwind CSS** - Utility-first CSS framework
- **shadcn/ui** - Modern UI components
- **Lucide React** - Beautiful icons

## Getting Started

1. Install dependencies:

```bash
npm install
```

2. Create your local env file:

```bash
cp .env.example .env.local
```

3. Fill in at least the core local variables in `.env.local`:

```bash
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your_public_key
SUPABASE_SECRET_KEY=sb_secret_your_server_key
NEXT_PUBLIC_MAPBOX_TOKEN=your_mapbox_public_token
```

4. Add Stripe values if you want pricing, checkout, settings billing, or webhook flows to work locally:

```bash
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
NEXT_PUBLIC_STRIPE_BASIC_MONTHLY_PRICE_ID=price_...
NEXT_PUBLIC_STRIPE_BASIC_ANNUAL_PRICE_ID=price_...
NEXT_PUBLIC_STRIPE_MONTHLY_PRICE_ID=price_...
NEXT_PUBLIC_STRIPE_ANNUAL_PRICE_ID=price_...
NEXT_PUBLIC_STRIPE_TEAM_MONTHLY_PRICE_ID=price_...
NEXT_PUBLIC_STRIPE_TEAM_ANNUAL_PRICE_ID=price_...
```

5. Start the development server:

```bash
npm run dev
```

6. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Environment Notes

- `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are required for auth and most app flows.
- `SUPABASE_SECRET_KEY` is required for privileged server routes. Never expose it in browser code.
- `NEXT_PUBLIC_MAPBOX_TOKEN` is required for the landing hero map and authenticated restaurant map.
- `STRIPE_SECRET_KEY` is required for Stripe API routes. Without it, billing routes will return configuration errors.
- `STRIPE_WEBHOOK_SECRET` is only required when testing webhook handling.
- Mixpanel, Sentry (`NEXT_PUBLIC_SENTRY_DSN` and/or `SENTRY_DSN`), Resend, Modal, People Data Labs, and Searchbug variables are optional unless you are testing those integrations locally.

## Local Test Routes

- `/` for the marketing site and updated header/navigation
- `/pricing` for the monthly-default pricing page
- `/onboarding/territory` for territory setup and account menu
- `/onboarding/team` for team setup, seat toggle, and account menu
- `/status/<jobId>` for the updated status shell
- `/restaurantmap` for the main authenticated workspace
- `/restaurantmap?settings=1` for the settings dialog over the workspace

## Verification

- `npm run dev` for local development
- `npm run lint` for repo-wide ESLint
- `npm run build` for a production build check

## Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run lint` - Run ESLint

## Contributing

1. Follow the existing code style and patterns
2. Use TypeScript for all new components
3. Follow shadcn/ui component patterns
4. Ensure responsive design for all screen sizes

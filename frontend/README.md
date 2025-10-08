# Restaurant Finder Frontend

A modern Next.js frontend for the Restaurant Finder application, built with TypeScript, Tailwind CSS, and shadcn/ui components.

## Features

- 🏪 Browse upcoming restaurant openings in Los Angeles
- 🔍 Search and filter restaurants by various criteria
- 📊 View statistics and analytics dashboard
- 🏛️ Search business entity information via California SOS
- 🔗 Generate lead research URLs
- 📱 Responsive design with modern UI components

## Tech Stack

- **Next.js 15** - React framework with App Router
- **TypeScript** - Type safety
- **Tailwind CSS** - Utility-first CSS framework
- **shadcn/ui** - Modern UI components
- **Lucide React** - Beautiful icons

## Getting Started

1. Install dependencies:

```bash
npm install
```

2. Set up environment variables:

```bash
# Create .env.local and add:
NEXT_PUBLIC_API_URL=http://localhost:8000
```

3. Start the development server:

```bash
npm run dev
```

4. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Project Structure

```
src/
├── app/
│   ├── layout.tsx          # Root layout
│   ├── page.tsx            # Main page
│   └── globals.css         # Global styles
├── components/
│   ├── ui/                 # shadcn/ui components
│   ├── RestaurantCard.tsx  # Restaurant display card
│   ├── FilterPanel.tsx     # Filtering interface
│   └── StatsDashboard.tsx  # Statistics display
└── lib/
    ├── api.ts              # API client
    └── utils.ts            # Utility functions
```

## API Integration

The frontend connects to the FastAPI backend at `http://localhost:8000` by default. The API client provides methods for:

- Fetching restaurant data with pagination and filtering
- Searching business entities
- Generating lead research URLs
- Retrieving statistics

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

#!/bin/bash

# Deploy frontend to Vercel
# This script guides you through deploying to Vercel

echo "🚀 Restaurant Finder - Vercel Deployment Script"
echo "================================================"
echo ""

# Check if vercel CLI is installed
if ! command -v vercel &> /dev/null
then
    echo "📦 Vercel CLI not found. Installing..."
    npm install -g vercel
fi

echo "📋 Pre-deployment checklist:"
echo ""
echo "✓ Make sure you have:"
echo "  1. A Vercel account (free at vercel.com)"
echo "  2. Your backend API URL ready"
echo "  3. (Optional) Mapbox token for map features"
echo ""

read -p "Press Enter to continue..."

cd frontend

echo ""
echo "🔧 Setting up environment variables..."
echo ""
echo "Please provide the following:"
echo ""

read -p "Backend API URL (e.g., https://your-api.railway.app): " API_URL
read -p "Mapbox token (optional, press Enter to skip): " MAPBOX_TOKEN

# Create .env.local for local testing
cat > .env.local << EOF
NEXT_PUBLIC_API_URL=$API_URL
EOF

if [ ! -z "$MAPBOX_TOKEN" ]; then
    echo "NEXT_PUBLIC_MAPBOX_TOKEN=$MAPBOX_TOKEN" >> .env.local
fi

echo ""
echo "✅ Environment variables saved to frontend/.env.local"
echo ""

echo "🏗️  Building frontend locally to test..."
npm run build

if [ $? -eq 0 ]; then
    echo ""
    echo "✅ Build successful!"
    echo ""
    echo "🚀 Now deploying to Vercel..."
    echo ""
    
    # Deploy to Vercel
    vercel --prod
    
    echo ""
    echo "✅ Deployment complete!"
    echo ""
    echo "📝 Don't forget to:"
    echo "  1. Add environment variables in Vercel dashboard"
    echo "  2. Update CORS settings in your backend to include the Vercel URL"
    echo "  3. Test the deployment"
    echo ""
else
    echo ""
    echo "❌ Build failed. Please fix the errors and try again."
    exit 1
fi


#!/bin/bash

echo "🔧 Supabase Integration Setup"
echo "=============================="
echo ""

# Check if .env exists
if [ -f "backend/python/.env" ]; then
    echo "✓ Found existing backend/.env file"
    echo ""
    read -p "Do you want to update it? (y/N): " update
    if [ "$update" != "y" ] && [ "$update" != "Y" ]; then
        echo "Skipping backend .env setup"
    else
        echo ""
        echo "Enter your Supabase credentials:"
        echo "(Find these in Supabase Dashboard → Settings → API)"
        echo ""
        read -p "SUPABASE_URL (https://xxx.supabase.co): " url
        read -p "SUPABASE_ANON_KEY: " anon_key
        
        cat > backend/python/.env << EOF
# Supabase Configuration
SUPABASE_URL=$url
SUPABASE_ANON_KEY=$anon_key

# Optional: Google Maps API
# GOOGLE_MAPS_API_KEY=your-key-here

# Debug
DEBUG=true
EOF
        echo "✓ Created backend/python/.env"
    fi
else
    echo "Setting up backend environment variables..."
    echo ""
    echo "Enter your Supabase credentials:"
    echo "(Find these in Supabase Dashboard → Settings → API)"
    echo ""
    read -p "SUPABASE_URL (https://xxx.supabase.co): " url
    read -p "SUPABASE_ANON_KEY: " anon_key
    
    cat > backend/python/.env << EOF
# Supabase Configuration
SUPABASE_URL=$url
SUPABASE_ANON_KEY=$anon_key

# Optional: Google Maps API
# GOOGLE_MAPS_API_KEY=your-key-here

# Debug
DEBUG=true
EOF
    echo "✓ Created backend/python/.env"
fi

echo ""

# Check if frontend .env.local exists
if [ -f "frontend/.env.local" ]; then
    echo "✓ Found existing frontend/.env.local file"
else
    echo "Setting up frontend environment variables..."
    cat > frontend/.env.local << EOF
# Backend API URL
NEXT_PUBLIC_API_URL=http://localhost:8000

# Optional: Direct Supabase access (not currently used)
# NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
# NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
EOF
    echo "✓ Created frontend/.env.local"
fi

echo ""
echo "=============================="
echo "✅ Setup Complete!"
echo ""
echo "Next steps:"
echo "1. Make sure ETL pipeline has run: cd backend/python/etl && python pipeline.py --data-path .."
echo "2. Start backend: cd backend/python && python main.py"
echo "3. Start frontend: cd frontend && npm run dev"
echo "4. Open http://localhost:3000"
echo ""


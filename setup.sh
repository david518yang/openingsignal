#!/bin/bash

# Restaurant Finder Setup Script
echo "🔧 Setting up Restaurant Finder Application"
echo "==========================================="

# Check Python version
python_version=$(python3 --version 2>&1)
if [[ $? -eq 0 ]]; then
    echo "✅ Python found: $python_version"
else
    echo "❌ Python 3 not found. Please install Python 3.8 or higher."
    exit 1
fi

# Check Node.js version
node_version=$(node --version 2>&1)
if [[ $? -eq 0 ]]; then
    echo "✅ Node.js found: $node_version"
else
    echo "❌ Node.js not found. Please install Node.js 18 or higher."
    exit 1
fi

# Setup backend
echo ""
echo "🐍 Setting up Backend..."
cd backend/python

if [ ! -d "venv" ]; then
    echo "Creating virtual environment..."
    python3 -m venv venv
fi

echo "Activating virtual environment and installing dependencies..."
source venv/bin/activate
pip install --upgrade pip
pip install -r requirements.txt

if [[ $? -eq 0 ]]; then
    echo "✅ Backend dependencies installed successfully"
else
    echo "❌ Failed to install backend dependencies"
    exit 1
fi

cd ../..

# Setup frontend
echo ""
echo "⚛️  Setting up Frontend..."
cd frontend

echo "Installing frontend dependencies..."
npm install

if [[ $? -eq 0 ]]; then
    echo "✅ Frontend dependencies installed successfully"
else
    echo "❌ Failed to install frontend dependencies"
    exit 1
fi

# Create environment file if it doesn't exist
if [ ! -f ".env.local" ]; then
    echo "Creating .env.local file..."
    echo "NEXT_PUBLIC_API_URL=http://localhost:8000" > .env.local
    echo "✅ Environment file created"
fi

cd ..

echo ""
echo "🎉 Setup completed successfully!"
echo ""
echo "📋 Next steps:"
echo "1. Configure your .env file with Supabase credentials"
echo "2. Run the application: ./start.sh"
echo "3. Open http://localhost:3000 in your browser"
echo ""
echo "📂 Project structure:"
echo "   backend/python/api/    - FastAPI backend server"
echo "   backend/python/etl/    - Data loading and ETL pipeline"
echo "   backend/python/agents/ - External service integrations"
echo "   frontend/              - Next.js frontend application"
echo ""
echo "🔧 Development commands:"
echo "   Backend:  cd backend/python && source venv/bin/activate && cd api && python main.py"
echo "   Frontend: cd frontend && npm run dev"
